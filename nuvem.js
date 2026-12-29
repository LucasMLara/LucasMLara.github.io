/* ══════════════════════════════════════════════════════════════
  NUVEM DO AGENTE — WebGL2 puro, sem biblioteca

  Grãos numa casca esférica deformada por ruído que anda no tempo, saindo
  de trás do terminal. Cada tecla digitada dá um tranco de ruído nos grãos e,
  quando o agente está respondendo, a nuvem se agita.
  Só liga quando a seção chega perto e só desenha enquanto está na tela.

  Sem nuvem (a seção fica como sempre foi) quando: sem WebGL2,
  prefers-reduced-motion, deviceMemory < 4, economia de dados, ou se o
  aparelho não sustentar fpsMinimo.
  ══════════════════════════════════════════════════════════════ */

const CONFIG = {
  graosDesktop: 60000,
  graosMobile: 12000,
  dprMax: 1.5,
  fpsMinimo: 24,
  janelaFpsMs: 3000,
};

const secao = document.getElementById('agente');
const canvas = document.getElementById('agNuvem');
const terminal = document.querySelector('#agente .ag-term');
const campo = document.getElementById('agInput');
const enviar = document.getElementById('agSend');
const mobile = window.matchMedia('(max-width: 768px)').matches;

const VERT = /* glsl */`#version 300 es
  precision highp float;
  uniform vec2 uTela;     // canvas em px de CSS
  uniform vec2 uCentro;   // centro da nuvem, em px de CSS
  uniform float uRaio;
  uniform float uTempo;
  uniform float uIntro;
  uniform float uAgito;
  uniform float uTecla;   // 0 parado, 1 digitando rápido
  uniform float uPonto;
  uniform float uForca;
  uniform vec4 uTextos[2]; // título e descrição: esquerda, topo, direita, base
  in vec3 aDirecao;
  in vec2 aRnd;
  out float vLuz;
  out float vAlpha;

  float hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  // 0 em cima do texto, 1 longe dele
  float longeDoTexto(vec2 px, vec4 r) {
    vec2 fora = max(max(r.xy - px, px - r.zw), 0.0);
    return smoothstep(6.0, 70.0, length(fora));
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
    vec3 n = aDirecao;

    // dobra a direção antes de medir o relevo: é o que dá cara de tecido, e não de bola
    vec3 q = n * 1.7 + 20.0;
    vec3 dobra = vec3(ruido(q + t), ruido(q.yzx - t), ruido(q.zxy + t * 0.7));
    vec3 m = n * 2.1 + dobra * 1.1 + 40.0;
    float crista = 1.0 - abs(ruido(m + vec3(0.0, -t, t)));
    crista *= crista;
    float volume = ruido(n * 1.1 + 60.0 + t * 0.8);
    float raio = 0.66 + crista * (0.34 + 0.12 * uAgito) + volume * 0.28;

    // parte dos grãos se solta da casca e sobe em volta
    float solto = step(0.86, aRnd.x);
    float vida = fract(aRnd.y + uTempo * (0.03 + aRnd.x * 0.03));
    raio += solto * vida * 0.55;
    vec3 p = (n + dobra * 0.22) * raio;
    p.y += solto * vida * 0.2;

    // tranco da tecla: chiado fino no relevo e faixas que escorregam para o lado
    float chiado = ruido(n * 7.0 + 30.0 + uTempo * 5.0);
    float faixa = hash3(vec3(floor(p.y * 9.0) + 50.0, floor(uTempo * 14.0), 3.0)) - 0.5;
    p += n * chiado * 0.55 * uTecla;
    p.x += faixa * step(0.28, abs(faixa)) * 0.9 * uTecla;

    float junta = 1.0 - pow(1.0 - clamp(uIntro * 1.2 - aRnd.x * 0.2, 0.0, 1.0), 3.0);
    p *= mix(1.9, 1.0, junta);

    float topo = smoothstep(-0.9, 0.9, n.y + dobra.y * 0.4);
    vLuz = smoothstep(0.3, 0.95, crista) * (0.4 + 0.6 * topo);
    vAlpha = mix(0.24 + 0.76 * vLuz, 0.7 * (1.0 - vida), solto) * junta * uForca;
    vAlpha *= 1.0 + 0.5 * uAgito + 0.45 * uTecla;

    float perto = 1.0 / (1.6 - p.z * 0.35);
    vec2 px = uCentro + vec2(p.x * 1.18, -p.y) * uRaio * perto * 1.6;
    vAlpha *= mix(0.06, 1.0, longeDoTexto(px, uTextos[0]) * longeDoTexto(px, uTextos[1]));
    gl_Position = vec4(px.x / uTela.x * 2.0 - 1.0, 1.0 - px.y / uTela.y * 2.0, 0.0, 1.0);
    gl_PointSize = uPonto * (1.15 + 1.25 * vLuz + aRnd.y * 0.5) * perto * 1.6;
  }
`;

const FRAG = /* glsl */`#version 300 es
  precision mediump float;
  uniform vec3 uCor;
  uniform float uClaro;
  in float vLuz;
  in float vAlpha;
  out vec4 saida;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    vec3 cor = mix(uCor, vec3(1.0), vLuz * vLuz * 0.45 * (1.0 - uClaro));
    float a = smoothstep(0.5, 0.15, d) * min(vAlpha, 1.0) * mix(1.0, 0.6, uClaro);
    // no escuro soma luz (alpha 0); no claro cobre o fundo como tinta
    saida = vec4(cor * a, a * uClaro);
  }
`;

function podeLigar() {
  if (!secao || !canvas || !terminal) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (navigator.deviceMemory && navigator.deviceMemory < 4) return false;
  return !(navigator.connection && navigator.connection.saveData);
}

function compilar(gl) {
  const programa = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([tipo, fonte]) => {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, fonte);
    gl.compileShader(shader);
    gl.attachShader(programa, shader);
  });
  gl.linkProgram(programa);
  return gl.getProgramParameter(programa, gl.LINK_STATUS) ? programa : null;
}

function semear(gl, programa, total) {
  const dados = new Float32Array(total * 5);
  for (let i = 0; i < total; i += 1) {
    const y = Math.random() * 2 - 1;
    const ang = Math.random() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    dados.set([Math.cos(ang) * r, y, Math.sin(ang) * r, Math.random(), Math.random()], i * 5);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW);
  [['aDirecao', 3, 0], ['aRnd', 2, 12]].forEach(([nome, tamanho, inicio]) => {
    const local = gl.getAttribLocation(programa, nome);
    gl.enableVertexAttribArray(local);
    gl.vertexAttribPointer(local, tamanho, gl.FLOAT, false, 20, inicio);
  });
}

function ligar() {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  const programa = gl && compilar(gl);
  if (!programa) {
    window.nuvemStatus = 'sem-webgl';
    return;
  }
  const total = mobile ? CONFIG.graosMobile : CONFIG.graosDesktop;
  const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprMax);
  gl.useProgram(programa);
  semear(gl, programa, total);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = (nome) => gl.getUniformLocation(programa, nome);
  const locais = {
    tempo: u('uTempo'), intro: u('uIntro'), agito: u('uAgito'), tecla: u('uTecla'),
  };

  const medir = () => {
    const s = secao.getBoundingClientRect();
    const t = terminal.getBoundingClientRect();
    canvas.width = Math.round(s.width * dpr);
    canvas.height = Math.round(s.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('uTela'), s.width, s.height);
    // sai de trás da quina de cima do terminal, no vazio à direita do título
    gl.uniform2f(
      u('uCentro'),
      t.right - s.left - t.width * (mobile ? 0.2 : 0.04),
      t.top - s.top + (mobile ? 10 : 110),
    );
    const textos = ['.services-heading', '.ag-desc'].flatMap((seletor) => {
      const visivel = [...secao.querySelectorAll(`${seletor} > span`)].find((el) => el.offsetWidth);
      const r = (visivel || secao.querySelector(seletor)).getBoundingClientRect();
      return [r.left - s.left, r.top - s.top, r.right - s.left, r.bottom - s.top];
    });
    gl.uniform4fv(u('uTextos'), textos);
    gl.uniform1f(u('uRaio'), mobile ? t.width * 0.34 : Math.min(t.width * 0.31, 270));
    gl.uniform1f(u('uPonto'), 1.35 * dpr);
    gl.uniform1f(u('uForca'), mobile ? 0.5 : 0.75);
  };

  const pintar = () => {
    const claro = document.documentElement.dataset.theme === 'light';
    const cor = getComputedStyle(document.documentElement)
      .getPropertyValue(claro ? '--accent' : '--accent2').trim();
    const rgb = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255);
    gl.uniform3fv(u('uCor'), rgb);
    gl.uniform1f(u('uClaro'), claro ? 1 : 0);
  };

  medir();
  pintar();
  new ResizeObserver(medir).observe(secao);
  // o idioma muda a largura do título; o tema muda a cor
  new MutationObserver(() => { medir(); pintar(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-lang', 'lang'] });

  let quadro = 0;
  let anterior = 0;
  let tempo = 40;
  let intro = 0;
  let agito = 0;
  let tecla = 0;
  let janela = null;

  const parar = (motivo) => {
    cancelAnimationFrame(quadro);
    quadro = 0;
    janela = null;
    if (motivo) {
      canvas.classList.remove('ativa');
      window.nuvemStatus = motivo;
    }
  };

  const desenhar = (agora) => {
    const dt = Math.min((agora - anterior) / 1000, 0.05);
    anterior = agora;
    // agente pensando: o botão de enviar fica travado enquanto a resposta não termina
    agito += ((enviar && enviar.disabled ? 1 : 0) - agito) * Math.min(1, dt * 3);
    tecla *= Math.exp(-dt * 4.5); // o tranco morre em cerca de meio segundo
    tempo += dt * (1 + agito * 3 + tecla * 2);
    intro = Math.min(1, intro + dt / 1.8);
    gl.uniform1f(locais.tempo, tempo);
    gl.uniform1f(locais.intro, intro);
    gl.uniform1f(locais.agito, agito);
    gl.uniform1f(locais.tecla, tecla);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, total);

    if (!janela) janela = { inicio: agora, quadros: 0 };
    janela.quadros += 1;
    const duracao = agora - janela.inicio;
    if (duracao >= CONFIG.janelaFpsMs) {
      if ((janela.quadros * 1000) / duracao < CONFIG.fpsMinimo) {
        parar('fps-baixo');
        return;
      }
      janela = null;
    }
    quadro = requestAnimationFrame(desenhar);
  };

  if (campo) {
    campo.addEventListener('input', () => {
      tecla = Math.min(1, tecla + 0.5);
      canvas.dataset.trancos = Number(canvas.dataset.trancos || 0) + 1;
    });
  }
  canvas.addEventListener('webglcontextlost', () => parar('contexto-perdido'));
  canvas.classList.add('ativa');
  window.nuvemStatus = 'ligada';

  new IntersectionObserver(([entrada]) => {
    if (window.nuvemStatus !== 'ligada') return;
    if (!entrada.isIntersecting) {
      parar();
    } else if (!quadro) {
      anterior = performance.now();
      quadro = requestAnimationFrame(desenhar);
    }
  }).observe(secao);
  // aba escondida congela o requestAnimationFrame: a janela de fps recomeça na volta
  document.addEventListener('visibilitychange', () => { janela = null; });
}

window.nuvemStatus = 'desligada';
if (podeLigar()) {
  const espera = new IntersectionObserver(([entrada]) => {
    if (!entrada.isIntersecting) return;
    espera.disconnect();
    ligar();
  }, { rootMargin: '300px' });
  espera.observe(secao);
}
