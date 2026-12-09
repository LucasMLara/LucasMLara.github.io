"""Gera os assets do hero WebGL a partir de Images/home.png.

Saídas (mesmo enquadramento nos quatro arquivos):
  Images/hero/mascara.webp      máscara da pessoa (rembg), branco = pessoa
  Images/hero/profundidade.webp profundidade (Depth Anything V2 Small), perto = claro,
                                suavizada e com o fundo zerado pela máscara
  Images/hero/retrato.webp      retrato recortado com alfa, até 1400px no lado maior
  Images/hero/retrato-800.webp  o mesmo retrato com 800px no lado maior (mobile)

O original Images/home.png não é alterado.
Uso: scripts/hero/preparar.ps1  (cria o venv, instala as dependências e chama este arquivo)
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parents[2]
MODELO_MASCARA = "u2net_human_seg"
MODELO_PROFUNDIDADE = "depth-anything/Depth-Anything-V2-Small-hf"


def gerar_mascara(img: Image.Image) -> np.ndarray:
    """Máscara 0..1 da pessoa, com borda levemente suavizada."""
    from rembg import new_session, remove

    sessao = new_session(MODELO_MASCARA)
    mascara = remove(img, session=sessao, only_mask=True).convert("L")
    mascara = mascara.filter(ImageFilter.GaussianBlur(1))
    return np.asarray(mascara, dtype=np.float32) / 255.0


def gerar_profundidade(img: Image.Image) -> np.ndarray:
    """Profundidade relativa do modelo, redimensionada para o tamanho da imagem."""
    from transformers import pipeline

    estimador = pipeline("depth-estimation", model=MODELO_PROFUNDIDADE, device="cpu")
    bruto = estimador(img)["predicted_depth"].squeeze().float().cpu().numpy()
    # Depth Anything devolve profundidade inversa: valor maior = mais perto.
    mapa = Image.fromarray(bruto, mode="F").resize(img.size, Image.Resampling.BICUBIC)
    return np.asarray(mapa, dtype=np.float32)


def normalizar_profundidade(prof: np.ndarray, mascara: np.ndarray, suavizar: float) -> np.ndarray:
    """Leva a profundidade da pessoa para 0..1, suaviza e zera o fundo."""
    dentro = prof[mascara > 0.5]
    baixo, alto = np.percentile(dentro, [2, 98])
    prof = np.clip((prof - baixo) / max(alto - baixo, 1e-6), 0.0, 1.0)
    img = Image.fromarray((prof * 255).astype(np.uint8), mode="L")
    img = img.filter(ImageFilter.GaussianBlur(suavizar))
    return (np.asarray(img, dtype=np.float32) / 255.0) * mascara


def caixa_da_pessoa(mascara: np.ndarray, margem: float) -> tuple[int, int, int, int]:
    """Recorte em volta da máscara, com margem, dentro dos limites da imagem."""
    alt, larg = mascara.shape
    linhas = np.where(mascara.max(axis=1) > 0.5)[0]
    colunas = np.where(mascara.max(axis=0) > 0.5)[0]
    pad_x, pad_y = int(larg * margem), int(alt * margem)
    esq = max(int(colunas[0]) - pad_x, 0)
    topo = max(int(linhas[0]) - pad_y, 0)
    dir_ = min(int(colunas[-1]) + 1 + pad_x, larg)
    base = min(int(linhas[-1]) + 1 + pad_y, alt)
    return esq, topo, dir_, base


def reduzir(img: Image.Image, lado_maior: int) -> Image.Image:
    escala = min(lado_maior / max(img.size), 1.0)
    tamanho = (round(img.width * escala), round(img.height * escala))
    return img.resize(tamanho, Image.Resampling.LANCZOS)


def kb(caminho: Path) -> str:
    return f"{caminho.stat().st_size / 1024:.1f} KB"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--entrada", type=Path, default=RAIZ / "Images" / "home.png")
    parser.add_argument("--saida", type=Path, default=RAIZ / "Images" / "hero")
    parser.add_argument("--lado-mapas", type=int, default=700, help="lado maior da máscara e da profundidade, em px")
    parser.add_argument("--margem", type=float, default=0.02, help="margem do recorte, fração do tamanho")
    args = parser.parse_args()

    original = Image.open(args.entrada).convert("RGB")
    args.saida.mkdir(parents=True, exist_ok=True)
    print(f"entrada: {args.entrada} {original.size}")

    print("1/3 máscara (rembg)...")
    mascara = gerar_mascara(original)
    print("2/3 profundidade (Depth Anything V2 Small, CPU)...")
    prof = gerar_profundidade(original)
    prof = normalizar_profundidade(prof, mascara, suavizar=max(original.width / 200, 1.5))

    print("3/3 recorte e exportação...")
    caixa = caixa_da_pessoa(mascara, args.margem)
    mascara_img = Image.fromarray((mascara * 255).astype(np.uint8), mode="L").crop(caixa)
    prof_img = Image.fromarray((prof * 255).astype(np.uint8), mode="L").crop(caixa)

    # retrato com alfa; pixels do fundo zerados para comprimir melhor
    rgb = np.asarray(original, dtype=np.float32) * mascara[..., None]
    retrato = Image.fromarray(rgb.astype(np.uint8), mode="RGB").crop(caixa)
    retrato.putalpha(mascara_img)

    saidas = {
        "mascara.webp": (reduzir(mascara_img, args.lado_mapas), {"lossless": True, "method": 6}),
        "profundidade.webp": (reduzir(prof_img, args.lado_mapas), {"lossless": True, "method": 6}),
        "retrato.webp": (reduzir(retrato, 1400), {"quality": 80, "alpha_quality": 80, "method": 6}),
        "retrato-800.webp": (reduzir(retrato, 800), {"quality": 78, "alpha_quality": 80, "method": 6}),
    }
    for nome, (img, opcoes) in saidas.items():
        destino = args.saida / nome
        img.save(destino, **opcoes)
        print(f"  {nome:18} {img.size[0]}x{img.size[1]}  {kb(destino)}")
    print(f"recorte aplicado (esq, topo, dir, base) no original: {caixa}")


if __name__ == "__main__":
    main()
