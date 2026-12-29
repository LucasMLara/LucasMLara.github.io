const html = document.documentElement;

/* ════════════════════════════════════════════════
     CONFIGURAÇÃO GLOBAL — edite aqui quando precisar
     DEFAULT_LANG: 'pt' = PT-BR primeiro | 'en' = EN primeiro
  ════════════════════════════════════════════════ */
const DEFAULT_LANG = 'pt';

/* 1. TEMA — localStorage > preferência do dispositivo */
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
html.setAttribute('data-theme', localStorage.getItem('theme') || (prefersDark ? 'dark' : 'light'));

/* 2. IDIOMA — aplica o padrão configurado */
function setLang(lang) {
  html.setAttribute('data-lang', lang);
  html.setAttribute('lang', lang === 'pt' ? 'pt-BR' : 'en');
  const btn = document.getElementById('langToggle');
  btn.textContent = lang === 'pt' ? '🇧🇷 PT' : '🇺🇸 EN';
  btn.setAttribute('aria-label', lang === 'pt' ? '🇧🇷 PT, switch to English' : '🇺🇸 EN, mudar para português');
  document.querySelectorAll('.stat-num').forEach((el) => renderStat(el));
  mostrarCurriculo(lang);
  // placeholders com versão PT/EN (data-ph-pt / data-ph-en)
  document.querySelectorAll('[data-ph-pt]').forEach((el) => {
    el.setAttribute('placeholder', lang === 'en' ? el.dataset.phEn : el.dataset.phPt);
  });
}

/* números da seção Sobre — formata no idioma ativo (2,5 / 2.5) */
function renderStat(el, value) {
  const v = value === undefined ? Number(el.dataset.current ?? el.dataset.count) : value;
  const decimals = Number(el.dataset.decimals || 0);
  el.dataset.current = v;
  el.textContent = v.toLocaleString(html.getAttribute('data-lang') === 'pt' ? 'pt-BR' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
setLang(DEFAULT_LANG);

/* 3. SPLASH — animação da logo */
function runLogoAnimation() {
  const strokeIds = ['s-bl', 's-br', 's-bolt'];
  const fills = document.querySelectorAll('.logo-fill');
  const wmStroke = document.getElementById('wm-stroke');
  const tag = document.getElementById('splashTag');

  // fase 1 — desenha os contornos (começa 150ms após load)
  setTimeout(() => {
    // ícone: cada traço com delay escalonado
    strokeIds.forEach((id, i) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.transition = `stroke-dashoffset 0.9s cubic-bezier(.6,0,.4,1) ${i * 0.15}s,
                               filter 0.9s ease ${i * 0.15}s`;
      el.style.strokeDashoffset = '0';
      el.style.filter = 'drop-shadow(0 0 8px var(--glow))';
    });
    // wordmark: começa junto mas mais devagar
    if (wmStroke) {
      wmStroke.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.5,0,.3,1) 0.15s';
      wmStroke.style.strokeDashoffset = '0';
    }
  }, 150);

  // fase 2 — fill começa a aparecer enquanto stroke ainda está visível
  // (começa quando o contorno do ícone está ~70% feito)
  setTimeout(() => {
    fills.forEach((f, i) => {
      f.style.transition = `opacity 0.7s ease ${i * 0.06}s`;
      f.style.opacity = '1';
    });
  }, 950);

  // fase 3 — strokes somem suavemente (fill já está aparente)
  setTimeout(() => {
    strokeIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.transition = 'opacity 0.8s ease, filter 0.8s ease';
      el.style.opacity = '0';
      el.style.filter = 'none';
    });
    if (wmStroke) {
      wmStroke.style.transition = 'opacity 0.8s ease';
      wmStroke.style.opacity = '0';
    }
  }, 1500);

  // fase 4 — tagline aparece (a splash sai quando o hero estiver pronto, ver LOADER)
  setTimeout(() => { tag.classList.add('show'); }, 1200);
}

// visitas repetidas e reduced-motion: logo já desenhada, sem animação
function showLogoStatic() {
  document.querySelectorAll('.logo-fill').forEach((f) => { f.style.opacity = '1'; });
  document.querySelectorAll('.logo-stroke, #wm-stroke').forEach((el) => { el.style.opacity = '0'; });
  document.getElementById('splashTag').classList.add('show');
}

// 1ª visita: o wordmark da splash viaja até o "ByLara" do menu enquanto o fundo abre
// e as partículas do hero começam a juntar. Só transform e opacity (leve no celular).
const LOGO_MS = 2100; // tempo mínimo da logo na tela
const VOO_MS = 850;
let logoAnimada = false;
function voarLogoParaMenu(splash) {
  const svg = document.getElementById('logo-svg');
  const wordmark = document.getElementById('wm-fill');
  const marca = document.querySelector('.nav-brand');
  if (!svg || !wordmark || !marca || typeof svg.animate !== 'function') return false;

  const alvo = document.createRange();
  alvo.selectNodeContents(marca);
  const destino = alvo.getBoundingClientRect();
  const origem = wordmark.getBoundingClientRect();
  const caixa = svg.getBoundingClientRect();
  if (!destino.width || !origem.width) return false;

  // leva o centro do wordmark ao centro da marca do menu, já na escala final
  const escala = destino.width / origem.width;
  const centro = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  const [ox, oy] = centro(origem);
  const [dx, dy] = centro(destino);
  const x = dx - caixa.left - (ox - caixa.left) * escala;
  const y = dy - caixa.top - (oy - caixa.top) * escala;

  splash.classList.add('voando');
  marca.style.opacity = '0';
  svg.style.transformOrigin = '0 0';
  const voo = svg.animate(
    [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) scale(${escala})` }],
    { duration: VOO_MS, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' },
  );
  const pousar = () => { marca.style.opacity = ''; splash.remove(); };
  voo.onfinish = pousar;
  setTimeout(pousar, VOO_MS + 400); // aba em segundo plano pode segurar o onfinish
  return true;
}

let splashDismissed = false;
function dismissSplash() {
  if (splashDismissed) return;
  splashDismissed = true;
  const splash = document.getElementById('splash');
  document.body.classList.remove('no-scroll');
  document.body.classList.remove('splash-active');
  const voou = logoAnimada && voarLogoParaMenu(splash);
  if (!voou) splash.classList.add('fade-out');
  if (typeof window.runHeroReveal === 'function') window.runHeroReveal();
  window.splashDone = true;
  window.dispatchEvent(new Event('splash:done'));
  if (!voou) setTimeout(() => splash.remove(), 700);
}

/* 3b. LOADER — a splash mostra "carregando · 00%" e espera a cena do hero
   (hero-webgl.js chama progress/done) ou a decisão pelo fallback */
const heroLoader = (() => {
  let resolveReady;
  let last = 0;
  const ready = new Promise((resolve) => { resolveReady = resolve; });
  const pctEl = document.getElementById('splashPct');
  const progress = (p) => {
    last = Math.max(last, Math.min(100, Math.round(p * 100)));
    if (pctEl) pctEl.textContent = String(last).padStart(2, '0');
  };
  return {
    ready,
    progress,
    done() { progress(1); resolveReady(); },
  };
})();
window.heroLoader = heroLoader;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/* 4. TOGGLES */
/* eslint-disable no-unused-vars -- chamadas pelos onclick do index.html */
function toggleTheme() {
  document.documentElement.classList.add('theme-transitioning');
  const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  setTimeout(() => {
    document.documentElement.classList.remove('theme-transitioning');
  }, 300);
}
function toggleLang() {
  setLang(html.getAttribute('data-lang') === 'pt' ? 'en' : 'pt');
}
function toggleMenu() {
  const menu = document.getElementById('mobileNav');
  const burger = document.getElementById('hamburger');
  menu.classList.toggle('open');
  burger.classList.toggle('open');
  const isOpen = menu.classList.contains('open');
  burger.setAttribute('aria-expanded', isOpen);
  burger.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
}
/* eslint-enable no-unused-vars */

// fechar menu ao clicar em link mobile
document.querySelectorAll('.mobile-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    document.getElementById('mobileNav').classList.remove('open');
    document.getElementById('hamburger').classList.remove('open');
  });
});

/* 5. NAV shadow + scroll progress */
window.addEventListener('scroll', () => {
  document.getElementById('nav').style.boxShadow = window.scrollY > 20 ? '0 4px 40px rgba(0,0,0,0.25)' : 'none';
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docH > 0 ? (window.scrollY / docH) * 100 : 0;
  document.getElementById('scrollProgress').style.transform = `scaleX(${pct / 100})`;
});

/* 6. TITLE TAB */
const originalTitle = document.title;
document.addEventListener('visibilitychange', () => {
  const lang = html.getAttribute('data-lang');
  const awayTitle = lang === 'pt' ? 'Volte logo! 👋' : 'Come back! 👋';
  document.title = document.visibilityState === 'visible' ? originalTitle : awayTitle;
});

/* 7. GSAP — hero reveal + scroll-triggered section reveals (respeita prefers-reduced-motion) */
if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);

  // títulos letra a letra: divide só durante a animação e devolve o HTML original no fim,
  // então leitor de tela, seleção de texto e troca de idioma seguem com o título inteiro
  const dividirEmLetras = (raiz) => {
    const nos = [];
    const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (walker.currentNode.data.trim()) nos.push(walker.currentNode);
    nos.forEach((no) => {
      const frag = document.createDocumentFragment();
      no.data.split(/([ \n]+)/).forEach((parte) => {
        if (!parte.trim()) { frag.append(parte); return; }
        const palavra = document.createElement('span');
        palavra.className = 'tl-palavra';
        [...parte].forEach((c) => {
          const letra = document.createElement('span');
          letra.className = 'tl-letra';
          letra.textContent = c;
          palavra.append(letra);
        });
        frag.append(palavra);
      });
      no.replaceWith(frag);
    });
  };

  const animarLetras = (alvos, delay = 0) => {
    const originais = alvos.map((el) => el.innerHTML);
    alvos.forEach(dividirEmLetras);
    // só o idioma visível entra na contagem do stagger
    const letras = alvos.flatMap((el) => [...el.querySelectorAll('.tl-letra')])
      .filter((l) => l.offsetParent !== null);
    const celular = window.matchMedia('(max-width: 768px)').matches;
    const de = { x: celular ? -28 : -70, y: celular ? -12 : -28, opacity: 0 };
    if (!celular) de.filter = 'blur(14px)'; // blur pesa no celular
    gsap.from(letras, {
      ...de,
      duration: 1.1,
      ease: 'expo.out',
      stagger: 0.045,
      delay,
      onComplete: () => alvos.forEach((el, i) => { el.innerHTML = originais[i]; }),
    });
  };

  const runHeroReveal = () => {
    const hero = document.querySelector('#home .hero-inner');
    if (!hero) return;
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const titulo = hero.querySelector('.hero-title');
    if (titulo && !semMovimento) {
      titulo.classList.add('por-letras');
      animarLetras([...titulo.querySelectorAll('.title-l1, .title-l2')], 0.3);
    }
    const els = hero.querySelectorAll(
      '.hero-label, .hero-title:not(.por-letras), .hero-desc, .hero-status, .hero-cta, .hero-agent-link, .hero-visual',
    );
    gsap.from(els, {
      y: 28, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power2.out', delay: 0.05,
    });
  };

  const initGsapScrollReveals = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const fromY = 36;
    const fromOpacity = 0;
    const duration = 0.65;
    const ease = 'power2.out';
    const start = 'top 88%';

    gsap.utils.toArray('.about-heading, .services-heading, .contact-heading').forEach((titulo) => {
      gsap.set(titulo, { opacity: 0 });
      ScrollTrigger.create({
        trigger: titulo,
        start: 'top 85%',
        once: true,
        onEnter: () => {
          gsap.set(titulo, { clearProps: 'opacity' });
          animarLetras([titulo]);
        },
      });
    });
    gsap.from('.about-photo-wrap', {
      scrollTrigger: { trigger: '#bio', start }, y: fromY, opacity: fromOpacity, filter: 'blur(4px)', duration, ease, delay: 0.08, clearProps: 'filter',
    });
    gsap.from('.skill-tag', {
      scrollTrigger: { trigger: '.skills-grid', start }, y: 20, opacity: fromOpacity, duration: 0.5, stagger: 0.05, ease, clearProps: 'all',
    });

    // números contam de 0 até o valor final ao entrar na tela
    document.querySelectorAll('.stat-num').forEach((el) => {
      const counter = { v: 0 };
      renderStat(el, 0);
      gsap.to(counter, {
        v: Number(el.dataset.count),
        duration: 1.4,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.about-stats', start, once: true },
        onUpdate: () => renderStat(el, counter.v),
        onComplete: () => renderStat(el, Number(el.dataset.count)),
      });
    });

    gsap.utils.toArray('.proj-card').forEach((card) => {
      gsap.from(card, {
        scrollTrigger: { trigger: card, start }, y: 28, opacity: fromOpacity, duration, ease, clearProps: 'all',
      });
    });

    // linha do tempo: a linha azul cresce com o scroll e acende cada ponto ao chegar nele
    const timeline = document.querySelector('.xp-timeline');
    if (timeline) {
      timeline.classList.add('xp-anim');
      gsap.fromTo('.xp-progress', { scaleY: 0 }, {
        scaleY: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: timeline, start: 'top 70%', end: 'bottom 70%', scrub: 0.4,
        },
      });
      gsap.utils.toArray('.xp-item').forEach((item) => {
        ScrollTrigger.create({
          trigger: item,
          start: 'top 70%',
          onEnter: () => item.classList.add('is-active'),
          onLeaveBack: () => item.classList.remove('is-active'),
        });
        gsap.from(item, {
          scrollTrigger: { trigger: item, start }, y: 24, opacity: fromOpacity, duration, ease,
        });
      });
    }

    gsap.from('.contact-options', {
      scrollTrigger: { trigger: '#contact', start }, y: 20, opacity: fromOpacity, duration: 0.5, stagger: 0.06, ease,
    });
  };
  window.runHeroReveal = runHeroReveal;
  window.initGsapScrollReveals = initGsapScrollReveals;
}

window.addEventListener('load', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const splashSeen = sessionStorage.getItem('splashSeen');
  const animateLogo = !prefersReducedMotion && !splashSeen;
  if (animateLogo) {
    sessionStorage.setItem('splashSeen', '1');
    document.body.classList.add('splash-active');
    logoAnimada = true;
    runLogoAnimation();
  } else {
    showLogoStatic();
  }
  // o contador só aparece se o carregamento passar do tempo da logo
  const mostrarContador = setTimeout(() => {
    document.getElementById('splashProgress')?.classList.add('show');
  }, animateLogo ? LOGO_MS : 400);
  heroLoader.ready.then(() => clearTimeout(mostrarContador));
  // sai quando o hero estiver pronto (e a logo tiver tempo de aparecer na 1ª visita);
  // teto de 6s caso o módulo do hero não carregue
  Promise.race([
    Promise.all([heroLoader.ready, wait(animateLogo ? LOGO_MS : 0)]),
    wait(6000),
  ]).then(dismissSplash);
  if (typeof window.initGsapScrollReveals === 'function') window.initGsapScrollReveals();
  initMiniUIs();
});

/* 8. MINI-INTERFACES DOS PROJETOS — cada card anima a sua; só roda com o card na tela.
   Sem GSAP ou com reduced-motion fica o estado final, definido no CSS. */
const miniTimelines = {
  agenda(card) {
    const slots = card.querySelectorAll('.ma-slot:not(.ma-new)');
    const novo = card.querySelector('.ma-new');
    const toast = card.querySelector('.ma-toast');
    return gsap.timeline({ repeat: -1, repeatDelay: 0.8 })
      .fromTo(slots, { scale: 0.6, opacity: 0 }, {
        scale: 1, opacity: 1, duration: 0.3, stagger: 0.14, ease: 'back.out(2)',
      })
      .fromTo(novo, { scale: 0.6, opacity: 0 }, {
        scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.5)',
      }, '+=0.3')
      .fromTo(toast, { y: 14, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.4, ease: 'power2.out',
      }, '+=0.15')
      .to({}, { duration: 2 })
      .to([slots, novo, toast], { opacity: 0, duration: 0.4 });
  },
  noticias(card) {
    const itens = card.querySelectorAll('.mn-item');
    const live = card.querySelector('.mn-live');
    // começa tudo espalhado e se junta na lista
    const espalhado = [[-60, -34, -12], [70, -8, 9], [-46, 22, 7], [58, 40, -10]];
    return gsap.timeline({ repeat: -1, repeatDelay: 0.6 })
      .fromTo(itens, {
        x: (i) => espalhado[i % 4][0], y: (i) => espalhado[i % 4][1], rotation: (i) => espalhado[i % 4][2], opacity: 0,
      }, { opacity: 0.75, duration: 0.4, stagger: 0.08 })
      .to(itens, {
        x: 0, y: 0, rotation: 0, opacity: 1, duration: 0.8, stagger: 0.1, ease: 'back.out(1.4)',
      }, '+=0.35')
      .fromTo(live, { opacity: 0 }, { opacity: 1, duration: 0.3 })
      .fromTo(card.querySelectorAll('.mn-vote'), { scale: 1 }, {
        scale: 1.3, duration: 0.18, stagger: 0.15, yoyo: true, repeat: 1,
      }, '+=0.2')
      .to({}, { duration: 1.8 })
      .to([itens, live], { opacity: 0, duration: 0.4 });
  },
  juridico(card) {
    const pdf = card.querySelector('.mj-pdf');
    const scan = card.querySelector('.mj-scan');
    const rows = card.querySelectorAll('.mj-row:not(.mj-head)');
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });
    tl.fromTo(scan, { y: 0, opacity: 1 }, {
      y: () => pdf.clientHeight, duration: 2.2, ease: 'none',
    });
    rows.forEach((row, i) => {
      tl.fromTo(row.querySelectorAll('.mj-cell'), { scaleX: 0, opacity: 0.7 }, {
        scaleX: 1, duration: 0.22, stagger: 0.07, ease: 'power1.out',
      }, 0.3 + i * 0.4)
        .fromTo(row.querySelector('.mj-ok'), { opacity: 0, scale: 0.4 }, {
          opacity: 1, scale: 1, duration: 0.2,
        }, '>');
    });
    return tl.to(scan, { opacity: 0, duration: 0.2 }, '<')
      .to({}, { duration: 1.6 })
      .to(card.querySelectorAll('.mj-cell, .mj-ok'), { opacity: 0, duration: 0.4 });
  },
  bylink(card) {
    const longa = card.querySelector('.ml-long');
    const btn = card.querySelector('.ml-btn');
    const result = card.querySelector('.ml-result');
    const bars = card.querySelectorAll('.ml-bars span');
    const num = card.querySelector('.ml-num');
    const contador = { v: 0 };
    return gsap.timeline({ repeat: -1, repeatDelay: 0.8 })
      .fromTo(longa, { clipPath: 'inset(0 100% 0 0)' }, {
        clipPath: 'inset(0 0% 0 0)', duration: 1.3, ease: 'steps(36)',
      })
      .to(btn, {
        scale: 0.92, duration: 0.1, yoyo: true, repeat: 1,
      }, '+=0.2')
      .fromTo(result, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35 })
      .fromTo(bars, { scaleY: 0 }, {
        scaleY: 1, duration: 0.5, stagger: 0.12, ease: 'power2.out',
      }, '+=0.2')
      .fromTo(contador, { v: 0 }, {
        v: 248,
        duration: 1.4,
        ease: 'power1.out',
        onUpdate: () => { num.textContent = Math.round(contador.v); },
      }, '<')
      .to({}, { duration: 1.8 })
      .to([result, bars], { opacity: 0, duration: 0.4 })
      .set(bars, { opacity: 1 });
  },
  chatlab(card) {
    const user = card.querySelector('.mc-user');
    const evs = card.querySelectorAll('.mc-ev');
    const todosTokens = card.querySelectorAll('.mc-tok');
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.8 })
      .fromTo(user, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35 })
      .addLabel('stream', '+=0.4');
    // PT e EN animam em paralelo: só a versão do idioma ativo está visível
    card.querySelectorAll('.mc-text').forEach((texto) => {
      tl.fromTo(texto.querySelectorAll('.mc-tok'), { opacity: 0 }, {
        opacity: 1, duration: 0.05, stagger: 0.07,
      }, 'stream');
    });
    return tl.fromTo(evs, { opacity: 0, x: -6 }, {
      opacity: 1, x: 0, duration: 0.2, stagger: 0.35,
    }, 'stream')
      .to({}, { duration: 2 })
      .to([user, todosTokens, evs], { opacity: 0, duration: 0.4 });
  },
};

// quebra a resposta do mini-chat em tokens (sempre; sem animação fica o texto inteiro)
function prepararTokens() {
  document.querySelectorAll('.mc-text[data-tokens]').forEach((el) => {
    el.dataset.tokens.split(' ').forEach((palavra) => {
      const tok = document.createElement('span');
      tok.className = 'mc-tok';
      tok.textContent = `${palavra} `;
      el.appendChild(tok);
    });
  });
}

function initMiniUIs() {
  prepararTokens();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof gsap === 'undefined' || reduce) return;
  const ativas = new Map();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const tl = ativas.get(entry.target);
      if (entry.isIntersecting) tl.play();
      else tl.pause();
    });
  }, { threshold: 0.2 });
  document.querySelectorAll('[data-mini]').forEach((card) => {
    const criar = miniTimelines[card.dataset.mini];
    if (!criar) return;
    const tl = criar(card).pause(0);
    ativas.set(card, tl);
    observer.observe(card);
  });
}

/* ── CURSOR ── só onde há mouse de verdade (em toque ele nem aparece: não gasta bateria).
   O anel só anima enquanto persegue o ponteiro; parado, o loop dorme. */
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const dot = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  let mx = 0; let my = 0; let rx = 0; let ry = 0;
  let anelRodando = false;

  const animateRing = () => {
    rx += (mx - rx) * 0.12;
    ry += (my - ry) * 0.12;
    ring.style.left = `${rx}px`;
    ring.style.top = `${ry}px`;
    if (Math.abs(mx - rx) + Math.abs(my - ry) > 0.5) requestAnimationFrame(animateRing);
    else anelRodando = false;
  };

  document.addEventListener('mousemove', (e) => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = `${mx}px`;
    dot.style.top = `${my}px`;
    if (!anelRodando) {
      anelRodando = true;
      requestAnimationFrame(animateRing);
    }
  });

  document.querySelectorAll('a, button, summary, .proj-card').forEach((el) => {
    el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
  });

  document.addEventListener('mouseleave', () => { dot.style.opacity = '0'; ring.style.opacity = '0'; });
  document.addEventListener('mouseenter', () => { dot.style.opacity = '1'; ring.style.opacity = '0.6'; });
}

/* 9. PERGUNTE AO MEU AGENTE — terminal que conversa com netlify/functions/agente.mjs.
   A chave da API fica só na function. Limites no cliente: 500 caracteres por mensagem,
   10 turnos de histórico e MAX_SESSAO perguntas por sessão (sessionStorage). */
(() => {
  const form = document.getElementById('agForm');
  if (!form) return;
  const log = document.getElementById('agLog');
  const input = document.getElementById('agInput');
  const contador = document.getElementById('agCount');
  const enviar = document.getElementById('agSend');
  const chips = document.querySelectorAll('.ag-chip');
  const cta = document.getElementById('agCta');

  const ENDPOINT = '/.netlify/functions/agente';
  const MAX_CARACTERES = 500;
  const MAX_TURNOS = 10;
  const MAX_SESSAO = 6; // perguntas por sessão do navegador; mude aqui e no aviso do index.html
  const CHAVE_SESSAO = 'agentePerguntas';
  const historico = [];
  let ocupado = false;

  const textos = {
    pt: {
      limiteSessao: `Você chegou ao limite de ${MAX_SESSAO} perguntas nesta sessão. Para continuar, fala direto com o Lucas: lucasml@live.com.`,
      erro: 'Não consegui responder agora. Fala direto com o Lucas: lucasml@live.com.',
      longa: `A pergunta passou de ${MAX_CARACTERES} caracteres. Pode resumir?`,
    },
    en: {
      limiteSessao: `You've reached the limit of ${MAX_SESSAO} questions for this session. `
        + 'To keep talking, reach Lucas directly: lucasml@live.com.',
      erro: "I couldn't answer right now. Please reach Lucas directly: lucasml@live.com.",
      longa: `Your question is over ${MAX_CARACTERES} characters. Could you shorten it?`,
    },
  };
  const idioma = () => (html.getAttribute('data-lang') === 'en' ? 'en' : 'pt');
  const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const usadas = () => Number(sessionStorage.getItem(CHAVE_SESSAO) || 0);

  input.addEventListener('input', () => {
    contador.textContent = `${input.value.length}/${MAX_CARACTERES}`;
  });

  function linha(tipo, quem) {
    const p = document.createElement('p');
    p.className = `ag-line ag-line--${tipo}`;
    const who = document.createElement('span');
    who.className = 'ag-who';
    who.textContent = quem;
    p.appendChild(who);
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  function travar(sim) {
    ocupado = sim;
    enviar.disabled = sim;
    chips.forEach((el) => { el.disabled = sim; });
    log.setAttribute('aria-busy', sim ? 'true' : 'false');
  }

  // digitação: o texto completo vai para leitores de tela de uma vez; a animação é só visual
  function escrever(p, texto) {
    const leitura = document.createElement('span');
    leitura.className = 'sr-only';
    leitura.textContent = texto;
    p.appendChild(leitura);
    const visivel = document.createElement('span');
    visivel.setAttribute('aria-hidden', 'true');
    p.appendChild(visivel);
    if (reduzMovimento()) {
      visivel.textContent = texto;
      return Promise.resolve();
    }
    const caret = document.createElement('span');
    caret.className = 'ag-caret';
    p.appendChild(caret);
    return new Promise((resolve) => {
      let i = 0;
      // respostas longas digitam mais rápido
      const passo = Math.max(1, Math.ceil(texto.length / 220));
      const timer = setInterval(() => {
        i = Math.min(texto.length, i + passo);
        visivel.textContent = texto.slice(0, i);
        log.scrollTop = log.scrollHeight;
        if (i >= texto.length) {
          clearInterval(timer);
          caret.remove();
          resolve();
        }
      }, 14);
    });
  }

  async function perguntar(pergunta) {
    const t = textos[idioma()];
    const texto = pergunta.trim();
    if (!texto || ocupado) return;
    if (texto.length > MAX_CARACTERES) {
      escrever(linha('erro', 'agente>'), t.longa);
      return;
    }
    if (usadas() >= MAX_SESSAO) {
      escrever(linha('erro', 'agente>'), t.limiteSessao);
      return;
    }

    const userLine = linha('user', 'você>');
    userLine.appendChild(document.createTextNode(texto));
    input.value = '';
    contador.textContent = `0/${MAX_CARACTERES}`;
    sessionStorage.setItem(CHAVE_SESSAO, String(usadas() + 1));
    travar(true);

    const resposta = linha('bot', 'agente>');
    const pensando = document.createElement('span');
    pensando.className = 'ag-caret';
    resposta.appendChild(pensando);

    const mensagens = [...historico, { role: 'user', content: texto }].slice(-MAX_TURNOS * 2);
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lang: idioma(), mensagens }),
      });
      const dados = await r.json().catch(() => ({}));
      pensando.remove();
      if (!r.ok || !dados.resposta) {
        resposta.className = 'ag-line ag-line--erro';
        await escrever(resposta, dados.erro || t.erro);
        return;
      }
      historico.push({ role: 'user', content: texto }, { role: 'assistant', content: dados.resposta });
      if (historico.length > MAX_TURNOS * 2) historico.splice(0, historico.length - MAX_TURNOS * 2);
      await escrever(resposta, dados.resposta);
      if (dados.contratar) cta.hidden = false;
    } catch (e) {
      pensando.remove();
      resposta.className = 'ag-line ag-line--erro';
      await escrever(resposta, t.erro);
    } finally {
      travar(false);
      log.scrollTop = log.scrollHeight;
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    perguntar(input.value);
  });
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      perguntar(chip.dataset[idioma() === 'en' ? 'qEn' : 'qPt']);
    });
  });
})();

/* 10. CONTATO — prévia ao vivo como objeto JS; envio pela function contato
   (n8n → WhatsApp), com mailto de reserva */
(() => {
  const form = document.getElementById('ctForm');
  if (!form) return;
  const campos = {
    nome: document.getElementById('ctNome'),
    email: document.getElementById('ctEmail'),
    texto: document.getElementById('ctTexto'),
  };
  const previa = {
    nome: document.getElementById('pvNome'),
    email: document.getElementById('pvEmail'),
    texto: document.getElementById('pvTexto'),
  };
  const erro = document.getElementById('ctErro');
  const status = document.getElementById('ctStatus');
  const botao = form.querySelector('.ct-submit');
  const textosEnvio = {
    pt: {
      enviando: 'Enviando…',
      ok: 'Mensagem enviada! Recebo na hora e respondo pelo seu e-mail.',
      fallback: 'Não consegui enviar por aqui. Abrindo o seu e-mail com a mensagem pronta…',
    },
    en: {
      enviando: 'Sending…',
      ok: "Message sent! I get it right away and I'll reply to your email.",
      fallback: "Couldn't send it from here. Opening your email app with the message ready…",
    },
  };
  const DESTINO = 'lucasml@live.com';
  const ASSUNTO = 'Contato via lucaslara.dev';
  const mensagensErro = {
    pt: { nome: 'Preencha o seu nome.', email: 'Informe um e-mail válido.', texto: 'Conte qual é a vaga ou o projeto.' },
    en: { nome: 'Please enter your name.', email: 'Please enter a valid email.', texto: 'Tell me about the role or project.' },
  };

  // a prévia mostra o valor como string JS (aspas e quebras de linha escapadas)
  const comoString = (valor) => JSON.stringify(valor.length > 400 ? `${valor.slice(0, 400)}…` : valor);
  Object.keys(campos).forEach((chave) => {
    campos[chave].addEventListener('input', () => {
      previa[chave].textContent = comoString(campos[chave].value);
      campos[chave].removeAttribute('aria-invalid');
      erro.hidden = true;
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const lang = html.getAttribute('data-lang') === 'en' ? 'en' : 'pt';
    const invalido = Object.keys(campos).find((chave) => !campos[chave].checkValidity()
      || !campos[chave].value.trim());
    if (invalido) {
      campos[invalido].setAttribute('aria-invalid', 'true');
      erro.textContent = mensagensErro[lang][invalido];
      erro.hidden = false;
      campos[invalido].focus();
      return;
    }
    enviar(lang);
  });

  // envia pela function (→ n8n → WhatsApp); se falhar, cai no mailto para a mensagem não se perder
  async function enviar(lang) {
    const t = textosEnvio[lang];
    const dados = {
      nome: campos.nome.value.trim(),
      email: campos.email.value.trim(),
      texto: campos.texto.value.trim(),
      lang,
      empresa: form.querySelector('[name="empresa"]').value, // honeypot
    };
    botao.disabled = true;
    status.className = 'ct-status';
    status.textContent = t.enviando;
    try {
      const r = await fetch('/.netlify/functions/contato', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(dados),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      status.className = 'ct-status ct-status--ok';
      status.textContent = t.ok;
      form.reset();
      Object.keys(previa).forEach((chave) => { previa[chave].textContent = '""'; });
    } catch (e) {
      status.className = 'ct-status ct-status--aviso';
      status.textContent = t.fallback;
      const corpo = `Nome: ${dados.nome}\nE-mail: ${dados.email}\n\n${dados.texto}`;
      window.location.href = `mailto:${DESTINO}?subject=${encodeURIComponent(ASSUNTO)}&body=${encodeURIComponent(corpo)}`;
    } finally {
      botao.disabled = false;
    }
  }
})();

/* 11. CURRÍCULO — abas PT/EN (padrão ARIA de tabs: clique e setas do teclado).
   Acompanha o idioma do site; o visitante pode trocar a aba à vontade. */
function mostrarCurriculo(idioma, focar = false) {
  const abas = document.querySelectorAll('.cv-tab');
  if (!abas.length) return;
  abas.forEach((aba) => {
    const ativa = aba.dataset.cv === idioma;
    aba.setAttribute('aria-selected', String(ativa));
    aba.setAttribute('tabindex', ativa ? '0' : '-1');
    document.getElementById(aba.getAttribute('aria-controls')).hidden = !ativa;
    if (ativa && focar) aba.focus();
  });
}
document.querySelectorAll('.cv-tab').forEach((aba) => {
  aba.addEventListener('click', () => mostrarCurriculo(aba.dataset.cv));
  aba.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    mostrarCurriculo(aba.dataset.cv === 'pt' ? 'en' : 'pt', true);
  });
});

/* 12. CURRÍCULO EM MODAL — <dialog> nativo: Esc fecha, foco fica preso dentro
   e volta para quem abriu. Abre por [data-abrir-cv] e pelo link direto #curriculo. */
(() => {
  const modal = document.getElementById('cvModal');
  if (!modal) return;
  // navegador sem <dialog>: os botões abrem o PDF do idioma ativo em nova aba
  if (typeof modal.showModal !== 'function') {
    document.querySelectorAll('[data-abrir-cv]').forEach((gatilho) => {
      gatilho.addEventListener('click', (e) => {
        e.preventDefault();
        const en = html.getAttribute('data-lang') === 'en';
        window.open(en ? 'curriculo-lucas-lara-en.pdf' : 'curriculo-lucas-lara.pdf', '_blank', 'noopener');
      });
    });
    return;
  }

  const abrir = () => {
    if (modal.open) return;
    mostrarCurriculo(html.getAttribute('data-lang') === 'en' ? 'en' : 'pt');
    html.classList.add('cv-aberto');
    modal.showModal();
  };

  document.querySelectorAll('[data-abrir-cv]').forEach((gatilho) => {
    gatilho.addEventListener('click', (e) => {
      e.preventDefault(); // os links do menu têm href="#curriculo": não rola a página
      abrir();
    });
  });
  document.getElementById('cvFechar').addEventListener('click', () => modal.close());
  // clique no fundo escurecido (fora da caixa) fecha
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });
  modal.addEventListener('close', () => {
    html.classList.remove('cv-aberto');
    if (window.location.hash === '#curriculo') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });

  // link direto: lucaslara.dev/#curriculo abre o modal
  if (window.location.hash === '#curriculo') window.addEventListener('splash:done', abrir, { once: true });
  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#curriculo') abrir();
  });
})();
