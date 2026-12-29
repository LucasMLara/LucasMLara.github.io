/* ══════════════════════════════════════════════════════════════
   CENA DE REDE — abre a seção do agente

   Pontos soltos viram um núcleo e abrem numa rede conforme o scroll. São 65
   frames em <canvas>, baixados só quando a seção está chegando. O palco é
   position: sticky e fica atrás do chat, que rola normalmente por cima.

   Sem JS, com prefers-reduced-motion ou economia de dados: fica a imagem
   parada (o último frame, já no HTML) atrás da seção.

   Frames gerados por scripts/rede/gerar-frames.ps1
   ══════════════════════════════════════════════════════════════ */
(() => {
  const TOTAL = 65;
  const ENTRADA = 0.35; // a cena começa com o palco ainda subindo (fração da tela)
  const DURACAO = 1.3; // telas de scroll, com o palco preso, até o último frame

  const secao = document.getElementById('agente');
  const palco = document.getElementById('redePalco');
  if (!secao || !palco) return;

  const parar = (motivo) => { window.redeStatus = { modo: 'parada', motivo }; };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { parar('reduced-motion'); return; }
  if (navigator.connection && navigator.connection.saveData) { parar('economia-de-dados'); return; }

  const canvas = palco.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const titulo = secao.querySelector('.ag-titulo');
  const conteudo = secao.querySelector('.ag-inner');
  const pasta = window.matchMedia('(min-aspect-ratio: 27/20)').matches ? 'paisagem' : 'retrato';
  const frames = new Array(TOTAL);
  const limitar = (x) => Math.max(0, Math.min(1, x));

  // o título fica preso no palco; o chat passa por baixo dele
  palco.append(titulo);
  secao.classList.add('com-rede');
  window.redeStatus = { modo: 'scroll', carregados: 0, frame: -1 };

  let alvo = 0;
  let atual = 0;
  let desenhado = null;
  let rodando = false;

  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const largura = Math.round(palco.clientWidth * dpr);
    const altura = Math.round(palco.clientHeight * dpr);
    if (canvas.width === largura && canvas.height === altura) return;
    canvas.width = largura;
    canvas.height = altura;
    desenhado = null;
  }

  // frame pedido ou, enquanto ele não chega, o carregado mais próximo
  function maisProximo(i) {
    for (let d = 0; d < TOTAL; d += 1) {
      if (frames[i - d]) return i - d;
      if (frames[i + d]) return i + d;
    }
    return -1;
  }

  function desenhar() {
    const i = maisProximo(Math.round(atual * (TOTAL - 1)));
    if (i < 0 || i === desenhado) return;
    const img = frames[i];
    const escala = Math.max(canvas.width / img.width, canvas.height / img.height);
    const w = img.width * escala;
    const h = img.height * escala;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    desenhado = i;
    window.redeStatus.frame = i;
    palco.classList.add('rede-pronta'); // troca a imagem parada pelo canvas
  }

  function quadro() {
    atual += (alvo - atual) * 0.18;
    if (Math.abs(alvo - atual) < 0.001) atual = alvo;
    desenhar();
    rodando = atual !== alvo;
    if (rodando) requestAnimationFrame(quadro);
  }

  function pedirQuadro() {
    if (rodando) return;
    rodando = true;
    requestAnimationFrame(quadro);
  }

  function aoRolar() {
    const tela = palco.clientHeight;
    const area = secao.getBoundingClientRect();
    if (area.top > tela || area.bottom < 0) return;
    alvo = limitar((ENTRADA * tela - area.top) / ((ENTRADA + DURACAO) * tela));
    // a rede escurece quando o chat chega, e o título sai antes de ser atropelado
    const topoChat = conteudo.getBoundingClientRect().top;
    const base = titulo.offsetTop + titulo.offsetHeight + palco.getBoundingClientRect().top;
    palco.style.setProperty('--chat', limitar((tela * 0.95 - topoChat) / (tela * 0.5)).toFixed(3));
    titulo.style.opacity = limitar((topoChat - base) / 24 + 1).toFixed(2);
    pedirQuadro();
  }

  // do grosso para o fino: poucos frames já dão a cena inteira, o resto suaviza
  async function carregar() {
    const ordem = [];
    [16, 8, 4, 2, 1].forEach((passo) => {
      for (let i = 0; i < TOTAL; i += passo) if (!ordem.includes(i)) ordem.push(i);
    });
    const baixar = async () => {
      while (ordem.length) {
        const i = ordem.shift();
        const img = new Image();
        img.src = `Images/rede/${pasta}/${String(i + 1).padStart(2, '0')}.webp`;
        try {
          // eslint-disable-next-line no-await-in-loop
          await img.decode();
          frames[i] = img;
          window.redeStatus.carregados += 1;
          pedirQuadro();
        } catch (erro) { /* frame perdido: maisProximo() usa o vizinho */ }
      }
    };
    await Promise.all(Array.from({ length: 6 }, baixar));
  }

  medir();
  aoRolar();
  window.addEventListener('scroll', aoRolar, { passive: true });
  window.addEventListener('resize', () => { medir(); aoRolar(); pedirQuadro(); });

  const vigia = new IntersectionObserver(([entrada]) => {
    if (!entrada.isIntersecting) return;
    vigia.disconnect();
    carregar();
  }, { rootMargin: '150% 0px' });
  vigia.observe(secao);
})();
