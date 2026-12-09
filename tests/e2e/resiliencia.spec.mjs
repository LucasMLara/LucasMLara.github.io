// Resiliência: quebra o site de propósito e confere que a página continua utilizável.
// Técnicas: page.route(...).abort() simula CDN/arquivo fora do ar; o contexto com
// javaScriptEnabled: false simula JS desligado; WEBGL_lose_context derruba a GPU.
import { test, expect } from '@playwright/test';
import { abrirHome, vigiarConsole } from './ajuda.mjs';

const conteudoVisivel = async (page) => {
  await expect(page.locator('#splash')).toHaveCount(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).not.toBe('hidden');
  await expect(page.locator('#home .hero-desc')).toBeVisible();
};

test('script.js fora do ar: a rede de segurança tira a splash e libera o scroll', async ({ page }) => {
  test.setTimeout(30_000);
  await page.route('**/script.js', (route) => route.abort());
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 12_000 }); // failsafe de 9s
  await conteudoVisivel(page);
});

test('JavaScript desligado: página legível, sem splash e com scroll', async ({ browser }) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexto.newPage();
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).not.toBe('hidden');
  await expect(page.locator('.hero-photo img')).toBeVisible();
  await expect(page.locator('#projects')).toBeAttached();
  // sem JS o modal não abre, então os botões de currículo são links diretos para o PDF
  await expect(page.locator('.hero-cta [data-abrir-cv]')).toHaveAttribute('href', 'curriculo-lucas-lara.pdf');
  await contexto.close();
});

test('GSAP (CDN) fora do ar: sem erros e conteúdo visível', async ({ page }) => {
  await page.route('**/cdn.jsdelivr.net/npm/gsap*/**', (route) => route.abort());
  const erros = vigiarConsole(page);
  await abrirHome(page);
  await conteudoVisivel(page);
  await expect(page.locator('#bio .about-heading')).toBeVisible();
  // a única mensagem aceitável é a falha de rede do próprio GSAP bloqueado
  expect(erros.filter((e) => !/net::ERR_FAILED|Failed to load resource/.test(e))).toEqual([]);
});

test('Three.js (CDN) fora do ar: hero cai no fallback', async ({ page }) => {
  await page.route('**/three@*/**', (route) => route.abort());
  await abrirHome(page);
  await expect.poll(() => page.evaluate(() => window.heroStatus.motivo)).toBe('three-nao-carregou');
  await expect(page.locator('.hero-photo img')).toBeVisible();
});

test('GPU perde o contexto no meio do uso: volta a foto e solta o pin', async ({ page }) => {
  await abrirHome(page);
  const modo = await page.evaluate(() => window.heroStatus.modo);
  test.skip(modo !== 'webgl', 'sem WebGL neste ambiente');

  await page.evaluate(() => {
    const gl = document.getElementById('heroCanvas').getContext('webgl2');
    gl.getExtension('WEBGL_lose_context').loseContext();
  });

  await expect.poll(() => page.evaluate(() => window.heroStatus.motivo)).toBe('contexto-webgl-perdido');
  await expect(page.locator('html')).toHaveClass(/hero-static/);
  await expect(page.locator('html')).not.toHaveClass(/hero-webgl/);
  await expect(page.locator('.hero-photo img')).toBeVisible();
  expect(await page.evaluate(() => window.ScrollTrigger.getAll().filter((t) => t.pin).length)).toBe(0);
});

test('navegador sem <dialog>: "Ver currículo" abre o PDF em nova aba', async ({ page }) => {
  // remove o suporte a <dialog> e grava as chamadas a window.open
  // (o Chromium headless baixa PDFs em vez de abri-los, então conferimos o que o site PEDE para abrir)
  await page.addInitScript(() => {
    HTMLDialogElement.prototype.showModal = undefined;
    window.aberturas = [];
    window.open = (url, alvo) => { window.aberturas.push({ url, alvo }); return null; };
  });
  await abrirHome(page);
  await page.locator('.hero-cta [data-abrir-cv]').click();
  expect(await page.evaluate(() => window.aberturas)).toEqual([{ url: 'curriculo-lucas-lara.pdf', alvo: '_blank' }]);

  // com o site em inglês, abre o PDF em inglês
  await page.locator('#langToggle').click();
  await page.locator('.hero-cta [data-abrir-cv]').click();
  expect(await page.evaluate(() => window.aberturas.at(-1).url)).toBe('curriculo-lucas-lara-en.pdf');
});

test('404 próprio: caminho inexistente mostra a página de erro com atalhos', async ({ page }) => {
  const resposta = await page.goto('/pagina/que/nao/existe');
  expect(resposta.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/não existe|doesn't exist/);
  await expect(page.locator('#caminho')).toHaveText('/pagina/que/nao/existe');
  await expect(page.getByRole('link', { name: /Ir para o início|Go to the homepage/ })).toHaveAttribute('href', '/');
  // CSS absoluto carregou mesmo em URL profunda
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/DM Mono/);
});
