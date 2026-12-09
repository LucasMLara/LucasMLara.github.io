/* Servidor estático mínimo só para os testes E2E (sem dependências).
   Imita o roteamento do Netlify que o site usa:
   - /pasta/            → /pasta/index.html
   - /pagina (sem .ext) → /pagina.html, se existir
   A Netlify Function (/.netlify/functions/agente) NÃO roda aqui: os testes
   do agente simulam a resposta com page.route(). */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORTA = Number(process.env.PORTA || 4173);

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};

async function existe(arquivo) {
  try {
    return (await stat(arquivo)).isFile();
  } catch {
    return false;
  }
}

async function resolver(urlPath) {
  const limpo = decodeURIComponent(urlPath.split('?')[0]);
  const alvo = path.join(RAIZ, limpo);
  if (!alvo.startsWith(RAIZ)) return null; // bloqueia ../
  if (limpo.endsWith('/')) return path.join(alvo, 'index.html');
  if (await existe(alvo)) return alvo;
  if (await existe(`${alvo}.html`)) return `${alvo}.html`;
  return null;
}

createServer(async (req, res) => {
  const arquivo = await resolver(req.url);
  if (!arquivo || !(await existe(arquivo))) {
    // como o Netlify: caminho inexistente recebe a 404.html do site, com status 404
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(await readFile(path.join(RAIZ, '404.html')));
    return;
  }
  const corpo = await readFile(arquivo);
  res.writeHead(200, { 'content-type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
  res.end(corpo);
}).listen(PORTA, () => {
  console.log(`servidor de testes em http://localhost:${PORTA}`);
});
