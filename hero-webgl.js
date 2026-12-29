/* ══════════════════════════════════════════════════════════════
   HERO "ESCANEADO PELA IA" — Three.js r170 (CDN, versão fixa)

   Ao carregar, partículas convergem e formam o retrato; o retrato real
   aparece por baixo. Com o scroll (pin), uma linha de scan desce: a parte
   já escaneada vira nuvem de pontos + contornos de profundidade; no fim as
   partículas escorrem para baixo. Cursor empurra as partículas e inclina
   o retrato.

   Fallback (fica a <picture> estática, título fixo, sem pin) quando:
   sem WebGL2, prefers-reduced-motion, deviceMemory < 4, falha ao
   carregar, ou o primeiro frame leva mais de 2,5s.
   ══════════════════════════════════════════════════════════════ */

const CONFIG = {
  threeUrl: 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  pontosDesktop: 60000,
  pontosMobile: 18000,
  dprMax: 1.5,
  limitePrimeiroFrameMs: 2500,
  relevo: 0.32, // profundidade máxima, em fração da largura do retrato
  introMs: 1800,
  fotoMs: 700,
  pinVh: 2.2, // duração do pin em alturas de tela
  tamanhoPonto: 1.35,
  // nuvem de areia que respira atrás do retrato
  nuvemDesktop: 90000,
  nuvemMobile: 18000,
  // false: o que a linha já percorreu (acima) vira pontos; abaixo ainda é foto.
  // true: o inverso (acima foto, abaixo pontos).
  scanInvertido: false,
  // vigia de desempenho: depois da intro, se o aparelho real ficar abaixo disto numa
  // janela inteira, a cena desliga e volta a foto (24 deixa passar os 30 fps do modo
  // economia de bateria do iPhone)
  fpsMinimo: 24,
  janelaFpsMs: 3000,
};

const root = document.documentElement;
const canvas = document.getElementById('heroCanvas');
const hero = document.getElementById('home');
const caixa = document.querySelector('#home .hero-photo');
const scanLabel = document.getElementById('scanLabel');
const scanPct = document.getElementById('scanPct');
const etapasTitulo = [...document.querySelectorAll('#heroTitle .title-stage')];
const loader = window.heroLoader || { progress() {}, done() {} };
const mobile = window.matchMedia('(max-width: 768px)').matches;

window.heroStatus = { modo: 'carregando' };

function usarFallback(motivo) {
  root.classList.remove('hero-webgl');
  root.classList.add('hero-static');
  window.heroStatus = { modo: 'fallback', motivo };
  loader.done();
}

function motivoParaFallback() {
  if (!canvas || !hero || !caixa) return 'sem-dom';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'reduced-motion';
  if (navigator.deviceMemory && navigator.deviceMemory < 4) return 'pouca-memoria';
  // "economizar dados" ligado (Android/Chrome): não baixa o Three.js nem as texturas
  if (navigator.connection && navigator.connection.saveData) return 'economia-de-dados';
  const teste = document.createElement('canvas').getContext('webgl2');
  if (!teste) return 'sem-webgl';
  const perder = teste.getExtension('WEBGL_lose_context');
  if (perder) perder.loseContext();
  return null;
}

function carregarImagem(src) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img.decode().then(() => img);
}

function pixels(img, largura, altura) {
  const c = document.createElement('canvas');
  c.width = largura;
  c.height = altura;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, largura, altura);
  return ctx.getImageData(0, 0, largura, altura).data;
}

// recorte "cover" da imagem dentro da caixa (igual ao object-fit: cover do fallback)
function recorteCover(aspectoImagem, aspectoCaixa) {
  if (aspectoCaixa > aspectoImagem) {
    const escalaV = aspectoImagem / aspectoCaixa;
    return {
      offU: 0, offV: (1 - escalaV) / 2, escalaU: 1, escalaV,
    };
  }
  const escalaU = aspectoCaixa / aspectoImagem;
  return {
    offU: (1 - escalaU) / 2, offV: 0, escalaU, escalaV: 1,
  };
}

// amostra pontos dentro da máscara; regiões claras (gotas, brilho da pele) ganham mais pontos
function amostrarPontos(total, mapas, recorte) {
  const {
    largura, altura, mascara, prof, lum,
  } = mapas;
  const alvo = new Float32Array(total * 3);
  const inicio = new Float32Array(total * 3);
  const luminancia = new Float32Array(total);
  const aleatorio = new Float32Array(total);
  let n = 0;
  let tentativas = 0;
  while (n < total && tentativas < total * 60) {
    tentativas += 1;
    const bu = Math.random();
    const bv = Math.random();
    const px = Math.min(largura - 1, Math.floor((recorte.offU + bu * recorte.escalaU) * largura));
    const vImagem = recorte.offV + bv * recorte.escalaV; // 0 = base da imagem
    const py = Math.min(altura - 1, Math.floor((1 - vImagem) * altura));
    const k = (py * largura + px) * 4;
    const l = lum[k] / 255;
    if (mascara[k] > 127 && Math.random() < 0.3 + 0.7 * Math.sqrt(l)) {
      alvo.set([bu - 0.5, bv - 0.5, prof[k] / 255], n * 3);
      const ang = Math.random() * Math.PI * 2;
      const raio = 0.6 + Math.random() * 1.4;
      const z = (Math.random() - 0.3) * 1.6;
      inicio.set([Math.cos(ang) * raio, Math.sin(ang) * raio * 1.2, z], n * 3);
      luminancia[n] = l;
      aleatorio[n] = Math.random();
      n += 1;
    }
  }
  return {
    alvo, inicio, luminancia, aleatorio, n,
  };
}

const VERT_PONTOS = /* glsl */`
  uniform vec2 uBox;
  uniform float uRelevo;
  uniform float uIntro;
  uniform float uFoto;
  uniform float uScan;
  uniform float uDispersao;
  uniform float uTempo;
  uniform vec2 uMouse;
  uniform float uMouseAtivo;
  uniform float uTamanho;
  uniform float uFocal;
  uniform float uInverte;
  attribute vec3 aInicio;
  attribute float aLum;
  attribute float aRnd;
  varying float vAlpha;
  varying float vLum;
  varying float vQuente;
  varying float vEsc;

  float suave(float t) {
    return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }
  float hash(float n) { return fract(sin(n) * 43758.5453); }

  void main() {
    vec3 alvo = vec3(position.xy * uBox, position.z * uRelevo * uBox.x);
    vec3 ini = vec3(aInicio.xy * uBox, aInicio.z * uBox.x);
    float t = suave(clamp(uIntro * 1.35 - aRnd * 0.35, 0.0, 1.0));
    vec3 p = mix(ini, alvo, t);

    // respiração leve
    p.x += sin(uTempo * 0.8 + aRnd * 31.0) * 0.6;
    p.y += cos(uTempo * 0.7 + aRnd * 17.0) * 0.6;

    // cursor empurra como fumaça; a volta é suave porque uMouse/uMouseAtivo são interpolados
    vec2 dm = p.xy - uMouse;
    float raio = 0.24 * uBox.x;
    float forca = uMouseAtivo * smoothstep(raio, 0.0, length(dm));
    p.xy += normalize(dm + 0.0001) * forca * 0.14 * uBox.x;
    p.z += forca * 0.18 * uBox.x;

    // dispersão final: escorre para baixo e para fora
    float s = clamp(uDispersao * 1.4 - aRnd * 0.4, 0.0, 1.0);
    s *= s;
    p.y -= s * (0.9 + aRnd * 1.6) * uBox.y;
    p.x += s * (position.x * 1.4 + (aRnd - 0.5) * 0.9) * uBox.x;
    p.z += s * (aRnd - 0.5) * uBox.x;

    // região escaneada
    float v = position.y + 0.5;
    float linha = 1.0 - uScan;
    float esc = smoothstep(linha - 0.004, linha + 0.004, v);
    esc = mix(esc, 1.0 - esc, uInverte) * step(0.001, uScan);
    float ativo = step(0.001, uScan) * step(uScan, 0.999);
    vQuente = exp(-pow((v - linha) * 38.0, 2.0)) * ativo;

    float flicker = 0.78 + 0.22 * step(0.3, hash(floor(uTempo * 18.0) + aRnd * 91.0));
    float sobreFoto = uFoto * (1.0 - esc);
    vAlpha = mix(1.0, 0.14, sobreFoto) * mix(1.0, flicker, esc) * (1.0 - s);
    vLum = aLum;
    vEsc = esc;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float escala = (1.0 + vQuente * 1.4) * (1.0 + esc * 0.3) * (uFocal / -mv.z);
    gl_PointSize = uTamanho * (0.55 + 1.7 * pow(aLum, 1.3)) * escala;
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG_PONTOS = /* glsl */`
  uniform vec3 uCor;
  uniform vec3 uNucleo;
  uniform float uClaro;
  varying float vAlpha;
  varying float vLum;
  varying float vQuente;
  varying float vEsc;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float borda = smoothstep(0.5, 0.0, d);
    float nucleo = clamp(smoothstep(0.24, 0.0, d) * (0.3 + vLum) + vQuente, 0.0, 1.0);
    vec3 cor = mix(uCor, uNucleo, nucleo);
    float brilho = mix(0.3 + 0.95 * vLum + vQuente + vEsc * 0.45, 1.0, uClaro);
    float a = borda * vAlpha * mix(0.75, 0.4 + 0.6 * vLum, uClaro);
    gl_FragColor = vec4(cor * brilho, a);
  }
`;

// ── nuvem de areia: grãos numa casca esférica deformada por ruído que anda no tempo.
//    Tudo é calculado na GPU a partir de uma direção e dois sorteios; não usa vídeo nem modelo 3D.
function semearNuvem(total) {
  const direcao = new Float32Array(total * 3);
  const sorteio = new Float32Array(total * 2);
  for (let i = 0; i < total; i += 1) {
    const y = Math.random() * 2 - 1;
    const ang = Math.random() * Math.PI * 2;
    const raio = Math.sqrt(1 - y * y);
    direcao.set([Math.cos(ang) * raio, y, Math.sin(ang) * raio], i * 3);
    sorteio.set([Math.random(), Math.random()], i * 2);
  }
  return { direcao, sorteio };
}

const VERT_NUVEM = /* glsl */`
  uniform vec2 uBox;
  uniform float uTempo;
  uniform float uIntro;
  uniform float uScan;
  uniform float uDispersao;
  uniform vec2 uMouse;
  uniform float uMouseAtivo;
  uniform float uTamanho;
  uniform float uFocal;
  attribute vec2 aRnd;
  varying float vLuz;
  varying float vAlpha;

  float hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  // ruído de valor 3D, de -1 a 1
  float ruido(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x),
          mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
          mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    return a * 2.0 - 1.0;
  }

  void main() {
    float t = uTempo * 0.16;
    vec3 n = position;

    // dobra a direção antes de medir o relevo: é o que dá cara de tecido, e não de bola
    vec3 q = n * 1.7 + 20.0;
    vec3 dobra = vec3(ruido(q + t), ruido(q.yzx - t), ruido(q.zxy + t * 0.7));
    vec3 m = n * 2.1 + dobra * 1.1 + 40.0;
    float crista = 1.0 - abs(ruido(m + vec3(0.0, -t, t)));
    crista *= crista;
    float volume = ruido(n * 1.1 + 60.0 + t * 0.8);

    float raio = 0.66 + crista * 0.34 + volume * 0.28;
    // parte dos grãos se solta da casca e sobe em volta
    float solto = step(0.86, aRnd.x);
    float vida = fract(aRnd.y + uTempo * (0.03 + aRnd.x * 0.03));
    raio += solto * vida * 0.55;

    vec3 p = (n + dobra * 0.22) * raio;
    p.y += solto * vida * 0.2;

    // nasce espalhada junto com o retrato e abre no fim do scroll
    float junta = 1.0 - pow(1.0 - clamp(uIntro * 1.2 - aRnd.x * 0.2, 0.0, 1.0), 3.0);
    p *= mix(2.4, 1.0, junta) * (1.0 + uDispersao * (0.5 + aRnd.y));
    p *= vec3(1.18, 1.0, 0.8) * uBox.x;
    p.z -= uBox.x * 0.55;

    vec2 dm = p.xy - uMouse;
    float forca = uMouseAtivo * smoothstep(0.42 * uBox.x, 0.0, length(dm));
    p.xy += normalize(dm + 0.0001) * forca * 0.2 * uBox.x;

    // luz de cima: cristas viradas para o alto acendem, vales somem
    float topo = smoothstep(-0.9, 0.9, n.y + dobra.y * 0.4);
    vLuz = smoothstep(0.3, 0.95, crista) * (0.4 + 0.6 * topo);
    vAlpha = mix(0.24 + 0.76 * vLuz, 0.7 * (1.0 - vida), solto) * junta * (1.0 - uDispersao);
    vAlpha *= 1.0 - 0.5 * uScan; // no scan o protagonista é o rosto
    #ifdef CELULAR
      vAlpha *= smoothstep(-0.62, -0.42, p.y / uBox.y); // não passa por cima do texto
    #endif

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uTamanho * (1.15 + 1.25 * vLuz + aRnd.y * 0.5) * (uFocal / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG_NUVEM = /* glsl */`
  uniform vec3 uCor;
  uniform vec3 uNucleo;
  uniform float uClaro;
  varying float vLuz;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    vec3 cor = mix(uCor, uNucleo, vLuz * vLuz * 0.45 * (1.0 - uClaro));
    gl_FragColor = vec4(cor, smoothstep(0.5, 0.15, d) * vAlpha * mix(1.0, 0.6, uClaro));
  }
`;

const VERT_PLANO = /* glsl */`
  uniform vec2 uBox;
  uniform float uRelevo;
  uniform vec4 uRecorte;
  uniform sampler2D uProf;
  varying vec2 vUv;
  varying vec2 vImg;

  void main() {
    vUv = uv;
    vImg = uRecorte.xy + uv * uRecorte.zw;
    float d = texture2D(uProf, vImg).r;
    vec3 p = vec3(position.xy * uBox, d * uRelevo * uBox.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAG_PLANO = /* glsl */`
  uniform sampler2D uRetrato;
  uniform sampler2D uProf;
  uniform sampler2D uMascara;
  uniform vec2 uBox;
  uniform float uFoto;
  uniform float uScan;
  uniform float uDispersao;
  uniform float uTempo;
  uniform float uInverte;
  uniform vec3 uCor;
  uniform vec3 uNucleo;
  varying vec2 vUv;
  varying vec2 vImg;

  float hash(float n) { return fract(sin(n) * 43758.5453); }

  void main() {
    vec4 foto = texture2D(uRetrato, vImg);
    float m = texture2D(uMascara, vImg).r;
    float d = texture2D(uProf, vImg).r;

    float linha = 1.0 - uScan;
    float esc = smoothstep(linha - 0.003, linha + 0.003, vUv.y);
    esc = mix(esc, 1.0 - esc, uInverte) * step(0.001, uScan);

    // foto real onde ainda não foi escaneado
    float aFoto = foto.a * uFoto * (1.0 - esc) * (1.0 - uDispersao);

    // wireframe: curvas de nível da profundidade + linhas horizontais finas
    float f = d * 14.0;
    float distIso = min(fract(f), 1.0 - fract(f));
    float iso = 1.0 - smoothstep(0.0, fwidth(f) * 1.1, distIso);
    float faixa = 1.0 - smoothstep(0.0, 0.18, fract(vUv.y * uBox.y / 5.0));
    float flicker = 0.8 + 0.2 * step(0.3, hash(floor(uTempo * 20.0)));
    float aFio = (iso * 0.38 + faixa * 0.08) * m * step(0.02, d) * esc * flicker * (1.0 - uDispersao);

    // linha de scan
    float dy = (vUv.y - linha) * uBox.y;
    float ativo = step(0.001, uScan) * step(uScan, 0.999) * (1.0 - uDispersao);
    float nucleoLinha = exp(-pow(dy / 1.1, 2.0));
    float aLinha = (nucleoLinha + exp(-abs(dy) / 18.0) * 0.32) * ativo;

    vec3 cor = foto.rgb * aFoto + uCor * aFio + mix(uCor, uNucleo, nucleoLinha) * aLinha;
    float a = clamp(aFoto + aFio + aLinha, 0.0, 1.0);
    if (a < 0.003) discard;
    gl_FragColor = vec4(cor / max(aFoto + aFio + aLinha, 0.001), a);
  }
`;

function coresDoTema() {
  const estilo = getComputedStyle(root);
  const claro = root.getAttribute('data-theme') === 'light';
  const v = (nome) => estilo.getPropertyValue(nome).trim();
  return claro
    ? { claro, cor: v('--accent'), nucleo: v('--accent2') }
    : { claro, cor: v('--accent2'), nucleo: v('--text') };
}

function mostrarEtapa(n, estado) {
  if (n === estado.etapa) return;
  estado.etapa = n; // eslint-disable-line no-param-reassign
  etapasTitulo.forEach((el) => {
    const on = Number(el.dataset.stage) === n;
    if (window.gsap) {
      window.gsap.to(el, {
        opacity: on ? 1 : 0, filter: on ? 'blur(0px)' : 'blur(10px)', duration: 0.5, ease: 'power2.out', overwrite: true,
      });
    } else {
      el.style.opacity = on ? '1' : '0';
      el.style.filter = on ? 'none' : 'blur(10px)';
    }
  });
}

async function iniciar() {
  const motivo = motivoParaFallback();
  if (motivo) {
    usarFallback(motivo);
    return;
  }
  loader.progress(0.05);

  let THREE;
  try {
    THREE = await import(CONFIG.threeUrl);
  } catch (e) {
    usarFallback('three-nao-carregou');
    return;
  }
  loader.progress(0.4);

  let carregadas = 0;
  const contar = (img) => {
    carregadas += 1;
    loader.progress(0.4 + carregadas * 0.15);
    return img;
  };
  let imagens;
  try {
    imagens = await Promise.all([
      carregarImagem(mobile ? 'Images/hero/retrato-800.webp' : 'Images/hero/retrato.webp').then(contar),
      carregarImagem('Images/hero/mascara.webp').then(contar),
      carregarImagem('Images/hero/profundidade.webp').then(contar),
    ]);
  } catch (e) {
    usarFallback('assets-nao-carregaram');
    return;
  }
  // se a splash já saiu (teto de tempo), não troca a foto por canvas na frente do usuário
  if (window.splashDone) {
    usarFallback('carregou-tarde');
    return;
  }

  const inicioMontagem = performance.now();
  const [imgRetrato, imgMascara, imgProf] = imagens;
  THREE.ColorManagement.enabled = false;

  const mapaL = imgMascara.naturalWidth;
  const mapaA = imgMascara.naturalHeight;
  const mapas = {
    largura: mapaL,
    altura: mapaA,
    mascara: pixels(imgMascara, mapaL, mapaA),
    prof: pixels(imgProf, mapaL, mapaA),
    lum: pixels(imgRetrato, mapaL, mapaA),
  };
  const rect0 = caixa.getBoundingClientRect();
  const r = recorteCover(mapaL / mapaA, rect0.width / rect0.height);
  const amostra = amostrarPontos(mobile ? CONFIG.pontosMobile : CONFIG.pontosDesktop, mapas, r);

  const textura = (img) => {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const texRetrato = textura(imgRetrato);
  const texMascara = textura(imgMascara);
  const texProf = textura(imgProf);

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, alpha: true, powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprMax);
  renderer.setPixelRatio(dpr);

  // ── falha depois de começar (shader que não compila, GPU que perde o contexto,
  //    erro no render): desliga a cena, solta o pin e devolve a foto estática ──
  let falhou = false;
  let gatilhoScroll = null;
  const desistir = (motivoFalha) => {
    if (falhou) return;
    falhou = true;
    if (gatilhoScroll) gatilhoScroll.kill(true);
    hero.style.removeProperty('--hero-saida');
    hero.classList.remove('hero-saindo');
    usarFallback(motivoFalha);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };
  renderer.debug.onShaderError = () => desistir('shader-nao-compilou');
  canvas.addEventListener('webglcontextlost', () => desistir('contexto-webgl-perdido'));

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 10000);
  const grupo = new THREE.Group();
  cena.add(grupo);

  const tema = coresDoTema();
  const comum = {
    uBox: { value: new THREE.Vector2(rect0.width, rect0.height) },
    uRelevo: { value: CONFIG.relevo },
    uFoto: { value: 0 },
    uScan: { value: 0 },
    uDispersao: { value: 0 },
    uTempo: { value: 0 },
    uInverte: { value: CONFIG.scanInvertido ? 1 : 0 },
    uCor: { value: new THREE.Color(tema.cor) },
    uNucleo: { value: new THREE.Color(tema.nucleo) },
  };

  const geoPlano = new THREE.PlaneGeometry(1, 1, 100, 124);
  const matPlano = new THREE.ShaderMaterial({
    vertexShader: VERT_PLANO,
    fragmentShader: FRAG_PLANO,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...comum,
      uRecorte: { value: new THREE.Vector4(r.offU, r.offV, r.escalaU, r.escalaV) },
      uRetrato: { value: texRetrato },
      uMascara: { value: texMascara },
      uProf: { value: texProf },
    },
  });
  const plano = new THREE.Mesh(geoPlano, matPlano);
  plano.renderOrder = 0;
  grupo.add(plano);

  const geoPontos = new THREE.BufferGeometry();
  geoPontos.setAttribute('position', new THREE.BufferAttribute(amostra.alvo, 3));
  geoPontos.setAttribute('aInicio', new THREE.BufferAttribute(amostra.inicio, 3));
  geoPontos.setAttribute('aLum', new THREE.BufferAttribute(amostra.luminancia, 1));
  geoPontos.setAttribute('aRnd', new THREE.BufferAttribute(amostra.aleatorio, 1));
  geoPontos.setDrawRange(0, amostra.n);
  const matPontos = new THREE.ShaderMaterial({
    vertexShader: VERT_PONTOS,
    fragmentShader: FRAG_PONTOS,
    transparent: true,
    depthWrite: false,
    blending: tema.claro ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      ...comum,
      uIntro: { value: 0 },
      uMouse: { value: new THREE.Vector2(9999, 9999) },
      uMouseAtivo: { value: 0 },
      uTamanho: { value: CONFIG.tamanhoPonto * dpr },
      uFocal: { value: 1000 },
      uClaro: { value: tema.claro ? 1 : 0 },
    },
  });
  const pontos = new THREE.Points(geoPontos, matPontos);
  pontos.frustumCulled = false;
  pontos.renderOrder = 1;
  grupo.add(pontos);

  // a nuvem fica fora do grupo inclinado e é desenhada antes do retrato
  const semente = semearNuvem(mobile ? CONFIG.nuvemMobile : CONFIG.nuvemDesktop);
  const geoNuvem = new THREE.BufferGeometry();
  geoNuvem.setAttribute('position', new THREE.BufferAttribute(semente.direcao, 3));
  geoNuvem.setAttribute('aRnd', new THREE.BufferAttribute(semente.sorteio, 2));
  const matNuvem = new THREE.ShaderMaterial({
    vertexShader: VERT_NUVEM,
    fragmentShader: FRAG_NUVEM,
    defines: mobile ? { CELULAR: 1 } : {},
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: matPontos.blending,
    // mesmos objetos de uniform dos pontos do retrato: cursor, intro e tema andam juntos
    uniforms: matPontos.uniforms,
  });
  const nuvem = new THREE.Points(geoNuvem, matNuvem);
  nuvem.frustumCulled = false;
  nuvem.renderOrder = -1;
  cena.add(nuvem);

  // ── layout: o grupo acompanha a caixa da foto dentro do canvas ──
  let largura = 0;
  let altura = 0;
  let caixaRect = rect0;
  function acompanharLayout() {
    const c = canvas.getBoundingClientRect();
    caixaRect = caixa.getBoundingClientRect();
    if (c.width !== largura || c.height !== altura) {
      largura = c.width;
      altura = c.height;
      renderer.setSize(largura, altura, false);
      camera.aspect = largura / altura;
      const dist = (altura / 2) / Math.tan(THREE.MathUtils.degToRad(15));
      camera.position.set(0, 0, dist);
      camera.near = dist * 0.1;
      camera.far = dist * 4;
      camera.updateProjectionMatrix();
      matPontos.uniforms.uFocal.value = dist;
    }
    comum.uBox.value.set(caixaRect.width, caixaRect.height);
    grupo.position.set(
      caixaRect.left + caixaRect.width / 2 - (c.left + c.width / 2),
      (c.top + c.height / 2) - (caixaRect.top + caixaRect.height / 2),
      0,
    );
    nuvem.position.copy(grupo.position);
  }

  // ── tema ──
  new MutationObserver(() => {
    const t = coresDoTema();
    comum.uCor.value.setStyle(t.cor);
    comum.uNucleo.value.setStyle(t.nucleo);
    matPontos.uniforms.uClaro.value = t.claro ? 1 : 0;
    matPontos.blending = t.claro ? THREE.NormalBlending : THREE.AdditiveBlending;
    matPontos.needsUpdate = true;
    matNuvem.blending = matPontos.blending;
    matNuvem.needsUpdate = true;
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  // ── interação: cursor (desktop) e giroscópio (só onde não pede permissão) ──
  const alvoMouse = { x: 9999, y: 9999, ativo: 0 };
  const alvoInclina = { x: 0, y: 0 };
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const cx = caixaRect.left + caixaRect.width / 2;
    const cy = caixaRect.top + caixaRect.height / 2;
    alvoMouse.x = e.clientX - cx;
    alvoMouse.y = cy - e.clientY;
    alvoMouse.ativo = 1;
    alvoInclina.y = THREE.MathUtils.clamp(alvoMouse.x / caixaRect.width, -1, 1) * 0.12;
    alvoInclina.x = THREE.MathUtils.clamp(-alvoMouse.y / caixaRect.height, -1, 1) * 0.08;
  });
  hero.addEventListener('pointerleave', () => {
    alvoMouse.ativo = 0;
    alvoInclina.x = 0;
    alvoInclina.y = 0;
  });
  const giroscopioLivre = typeof window.DeviceOrientationEvent !== 'undefined'
    && typeof window.DeviceOrientationEvent.requestPermission !== 'function';
  if (mobile && giroscopioLivre) {
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma === null || e.beta === null) return;
      alvoInclina.y = THREE.MathUtils.clamp(e.gamma / 30, -1, 1) * 0.1;
      alvoInclina.x = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1) * 0.06;
    });
  }

  // ── scroll: pin no desktop; no mobile o scan acompanha a saída do hero, sem prender a tela ──
  const alvoScroll = { scan: 0, dispersao: 0 };
  const estadoTitulo = { etapa: 0 };
  const aoRolar = (p) => {
    alvoScroll.scan = THREE.MathUtils.clamp((p - 0.06) / 0.74, 0, 1);
    alvoScroll.dispersao = THREE.MathUtils.clamp((p - 0.85) / 0.15, 0, 1);
    let etapa = 0;
    if (p >= 0.58) etapa = 2;
    else if (p >= 0.3) etapa = 1;
    mostrarEtapa(etapa, estadoTitulo);
  };
  const ligarScroll = () => {
    const ST = window.ScrollTrigger;
    if (!ST) return;
    gatilhoScroll = ST.create(mobile
      ? {
        // mobile: o scan acompanha o próprio retrato subindo até a barra de navegação
        // (offsetTop ignora scroll e transforms; valores absolutos evitam erro no refresh)
        trigger: caixa,
        start: 0,
        end: () => {
          let topo = 0;
          for (let el = caixa; el; el = el.offsetParent) topo += el.offsetTop;
          return Math.max(topo + caixa.offsetHeight - 64, 200);
        },
        invalidateOnRefresh: true,
        onUpdate: (self) => aoRolar(self.progress),
      }
      : {
        trigger: hero,
        start: 'top top',
        end: () => `+=${window.innerHeight * CONFIG.pinVh}`,
        pin: true,
        refreshPriority: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => aoRolar(self.progress),
      });
    ST.refresh();
  };

  // ── loop: só renderiza com o hero visível e a aba ativa ──
  let visivel = true;
  let rodando = false;
  let ultimo = performance.now();
  let inicioIntro = null;
  let ultimaSaida = -1;
  const fps = { quadros: 0, tempo: 0 };
  window.heroStatus.fps = fps;
  const janela = { inicio: 0, quadros: 0 }; // vigia de desempenho (ver CONFIG.fpsMinimo)

  function quadro(agora) {
    if (falhou || !visivel || document.hidden) {
      rodando = false;
      return;
    }
    // vigia de desempenho: só conta depois da intro e da foto aparecerem
    if (inicioIntro !== null && agora - inicioIntro > CONFIG.introMs + CONFIG.fotoMs) {
      if (janela.inicio === 0) janela.inicio = agora;
      janela.quadros += 1;
      const duracao = agora - janela.inicio;
      if (duracao >= CONFIG.janelaFpsMs) {
        const fpsJanela = (janela.quadros * 1000) / duracao;
        window.heroStatus.fpsUltimaJanela = Math.round(fpsJanela);
        if (fpsJanela < CONFIG.fpsMinimo) {
          // aparelho fraco: tira a nuvem primeiro; só desliga a cena se não bastar
          if (!nuvem.visible) {
            desistir('fps-baixo');
            return;
          }
          nuvem.visible = false;
          window.heroStatus.nuvem = 'desligada-fps';
        }
        janela.inicio = agora;
        janela.quadros = 0;
      }
    }
    const dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;
    fps.quadros += 1;
    fps.tempo += dt;

    acompanharLayout();
    comum.uTempo.value += dt;
    if (inicioIntro !== null) {
      const decorrido = agora - inicioIntro;
      matPontos.uniforms.uIntro.value = Math.min(decorrido / CONFIG.introMs, 1);
      comum.uFoto.value = THREE.MathUtils.clamp((decorrido - CONFIG.introMs) / CONFIG.fotoMs, 0, 1);
    }
    const k = 1 - Math.exp(-dt * 10);
    comum.uScan.value += (alvoScroll.scan - comum.uScan.value) * k;
    comum.uDispersao.value += (alvoScroll.dispersao - comum.uDispersao.value) * k;
    // moldura e cards saem junto com as partículas (sem moldura vazia no fim)
    const saida = Math.round(comum.uDispersao.value * 1000) / 1000;
    if (saida !== ultimaSaida) {
      ultimaSaida = saida;
      hero.style.setProperty('--hero-saida', saida);
      hero.classList.toggle('hero-saindo', saida > 0.5);
    }
    const km = 1 - Math.exp(-dt * 6);
    const mu = matPontos.uniforms;
    if (alvoMouse.ativo) {
      if (mu.uMouseAtivo.value < 0.01) mu.uMouse.value.set(alvoMouse.x, alvoMouse.y);
      mu.uMouse.value.x += (alvoMouse.x - mu.uMouse.value.x) * km;
      mu.uMouse.value.y += (alvoMouse.y - mu.uMouse.value.y) * km;
    }
    mu.uMouseAtivo.value += (alvoMouse.ativo - mu.uMouseAtivo.value) * km * 0.6;
    grupo.rotation.x += (alvoInclina.x - grupo.rotation.x) * km;
    grupo.rotation.y += (alvoInclina.y - grupo.rotation.y) * km;

    if (scanLabel) {
      const s = comum.uScan.value;
      // some antes do fim para não cruzar o card do Beaufy (canto inferior esquerdo)
      const mostrar = s > 0.01 && s < 0.8 && comum.uDispersao.value < 0.05;
      scanLabel.style.opacity = mostrar ? '1' : '0';
      scanLabel.style.transform = `translateY(calc(${(s * caixaRect.height).toFixed(1)}px - 50%))`;
      scanPct.textContent = String(Math.round(s * 100)).padStart(3, '0');
    }

    try {
      renderer.render(cena, camera);
    } catch (erro) {
      desistir('erro-no-render');
      return;
    }
    requestAnimationFrame(quadro);
  }
  function retomar() {
    if (rodando || !visivel || document.hidden) return;
    rodando = true;
    ultimo = performance.now();
    janela.inicio = 0; // pausa (aba oculta, hero fora da tela) não conta como lentidão
    janela.quadros = 0;
    requestAnimationFrame(quadro);
  }
  new IntersectionObserver(([entrada]) => {
    visivel = entrada.isIntersecting;
    retomar();
  }).observe(hero);
  document.addEventListener('visibilitychange', retomar);

  const comecarIntro = () => { inicioIntro = performance.now(); };

  // ── primeiro frame: mede e decide entre canvas e fallback ──
  acompanharLayout();
  renderer.render(cena, camera);
  requestAnimationFrame(() => {
    const ms = performance.now() - inicioMontagem;
    window.heroStatus.primeiroFrameMs = Math.round(ms);
    if (falhou) return; // shader ou contexto já falharam no primeiro render
    if (ms > CONFIG.limitePrimeiroFrameMs || window.splashDone) {
      renderer.dispose();
      usarFallback(ms > CONFIG.limitePrimeiroFrameMs ? 'primeiro-frame-lento' : 'carregou-tarde');
      return;
    }
    root.classList.add('hero-webgl');
    ligarScroll();
    window.heroStatus.modo = 'webgl';
    window.heroStatus.pontos = amostra.n;
    loader.done();
    retomar();
    if (window.splashDone) comecarIntro();
    else window.addEventListener('splash:done', comecarIntro, { once: true });
  });
}

// qualquer erro inesperado na montagem: foto estática e splash liberada
iniciar().catch(() => usarFallback('erro-inesperado'));
