/* ══════════════════════════════════════════════════════════════
   Formulário de contato → n8n (EasyPanel) → WhatsApp do Lucas.
   POST /.netlify/functions/contato
   corpo: { nome, email, texto, lang: "pt"|"en", empresa: "" (honeypot) }
   resposta: { ok: true } | { erro: string }

   Env (Netlify → Site configuration → Environment variables, escopo Functions):
     N8N_CONTATO_WEBHOOK_URL  URL de produção do nó Webhook do n8n
     N8N_CONTATO_SECRET       segredo enviado no header x-bylara-secret;
                              o n8n confere (Header Auth) e recusa sem ele
   Sem essas variáveis a function responde 503 e o site cai no mailto.
   ══════════════════════════════════════════════════════════════ */

const LIMITES = { nome: 120, email: 160, texto: 2000 };
const LIMITE_IP = { pedidos: 5, janelaMs: 60 * 60 * 1000 }; // 5 mensagens por hora por IP
const TIMEOUT_N8N_MS = 8000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// por instância aquecida da function (melhor esforço, como no agente)
const pedidosPorIp = new Map();

function excedeuLimite(ip) {
  const agora = Date.now();
  const recentes = (pedidosPorIp.get(ip) || []).filter((t) => agora - t < LIMITE_IP.janelaMs);
  recentes.push(agora);
  pedidosPorIp.set(ip, recentes);
  if (pedidosPorIp.size > 5000) pedidosPorIp.clear();
  return recentes.length > LIMITE_IP.pedidos;
}

const json = (status, corpo) => new Response(JSON.stringify(corpo), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

function limpar(valor, max) {
  return typeof valor === 'string' ? valor.trim().slice(0, max) : '';
}

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { erro: 'método não permitido' });

  let corpo;
  try {
    corpo = await req.json();
  } catch {
    return json(400, { erro: 'JSON inválido' });
  }

  // honeypot: campo invisível que só robô preenche. Finge sucesso e descarta.
  if (limpar(corpo.empresa, 200)) return json(200, { ok: true });

  const nome = limpar(corpo.nome, LIMITES.nome);
  const email = limpar(corpo.email, LIMITES.email);
  const texto = limpar(corpo.texto, LIMITES.texto);
  const lang = corpo.lang === 'en' ? 'en' : 'pt';
  if (!nome || !texto || !EMAIL_RE.test(email)) return json(400, { erro: 'campos inválidos' });

  const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'desconhecido';
  if (excedeuLimite(ip)) return json(429, { erro: 'muitas mensagens; tente mais tarde' });

  const url = process.env.N8N_CONTATO_WEBHOOK_URL;
  const segredo = process.env.N8N_CONTATO_SECRET;
  if (!url || !segredo) {
    console.error('contato: N8N_CONTATO_WEBHOOK_URL ou N8N_CONTATO_SECRET ausente');
    return json(503, { erro: 'envio indisponível' });
  }

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-bylara-secret': segredo },
      body: JSON.stringify({
        nome,
        email,
        texto,
        lang,
        origem: 'lucaslara.dev',
        enviadoEm: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(TIMEOUT_N8N_MS),
    });
    if (!resp.ok) {
      console.error(`contato: n8n respondeu ${resp.status}`);
      return json(502, { erro: 'falha ao entregar a mensagem' });
    }
  } catch (e) {
    console.error('contato: n8n inacessível', e.name, e.message);
    return json(502, { erro: 'falha ao entregar a mensagem' });
  }

  return json(200, { ok: true });
};
