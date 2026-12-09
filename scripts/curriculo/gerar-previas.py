"""Gera as prévias (imagens) das páginas dos currículos para a seção #curriculo do site.

Entrada:  curriculo-lucas-lara.pdf (PT) e curriculo-lucas-lara-en.pdf (EN), na raiz do repo
Saída:    Images/curriculo/{pt,en}-{n}.webp, 960px de largura

Quando atualizar um PDF, rode de novo (usa o venv do hero, que já tem as dependências):
  scripts\\hero\\.venv\\Scripts\\python.exe -m pip install pypdfium2==4.30.0   (só na primeira vez)
  scripts\\hero\\.venv\\Scripts\\python.exe scripts\\curriculo\\gerar-previas.py
Se o número de páginas mudar, ajuste as <img> da seção #curriculo no index.html.
"""

from pathlib import Path

import pypdfium2 as pdfium

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "Images" / "curriculo"
LARGURA = 960
PDFS = {"pt": "curriculo-lucas-lara.pdf", "en": "curriculo-lucas-lara-en.pdf"}


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    for idioma, nome in PDFS.items():
        documento = pdfium.PdfDocument(RAIZ / nome)
        for indice in range(len(documento)):
            pagina = documento[indice]
            escala = LARGURA / pagina.get_width()
            imagem = pagina.render(scale=escala).to_pil().convert("RGB")
            destino = SAIDA / f"{idioma}-{indice + 1}.webp"
            imagem.save(destino, quality=82, method=6)
            print(f"{destino.relative_to(RAIZ)}  {imagem.size[0]}x{imagem.size[1]}  {destino.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
