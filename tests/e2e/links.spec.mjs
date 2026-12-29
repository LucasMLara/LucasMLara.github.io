// Página /links (bio do Instagram): ordem dos links, contagem de cliques, tema e idioma.
import { test, expect } from '@playwright/test';
import { vigiarConsole } from './ajuda.mjs';

const ESPERADOS = [
  ['ig-portfolio', '/'],
  ['ig-cv-pt', '/curriculo-lucas-lara.pdf'],
  ['ig-cv-en', '/curriculo-lucas-lara-en.pdf'],
  ['ig-github', 'https://github.com/LucasMLara'],
  ['ig-linkedin', 'https://linkedin.com/in/lucasmlara'],
  ['ig-gamehub', 'https://gamehub.lucaslara.dev'],
  ['ig-contato', '/#contact'],
];

test.use({ locale: 'pt-BR', colorScheme: 'dark' });

test('links na ordem certa, sem erro de console nem scroll lateral', async ({ page, request }) => {
  const erros = vigiarConsole(page);
  await page.goto('/links/');
  const links = await page.locator('a[data-r]').evaluateAll((els) => els.map((a) => [a.dataset.r, a.getAttribute('href')]));
  expect(links).toEqual(ESPERADOS);
  expect((await request.get('/curriculo-lucas-lara.pdf')).ok()).toBe(true);
  expect((await request.get('/curriculo-lucas-lara-en.pdf')).ok()).toBe(true);
  await expect(page.locator('footer')).toHaveText(/Desenvolvido por\s*.*ByLara/s);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(erros).toEqual([]);
});

test('cada clique chama o slug certo no encurtador', async ({ page }) => {
  const chamados = [];
  await page.route('**/r/*', (rota) => {
    chamados.push(new URL(rota.request().url()).pathname);
    return rota.fulfill({ status: 204 });
  });
  await page.goto('/links/');
  // fica na página para clicar em todos
  await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault()));
  const links = page.locator('a[data-r]');
  for (let i = 0; i < ESPERADOS.length; i += 1) await links.nth(i).click();
  await expect.poll(() => chamados).toEqual(ESPERADOS.map(([slug]) => `/r/${slug}`));
});

test('com o encurtador fora do ar, o contato ainda abre a seção da home', async ({ page }) => {
  await page.route('**/r/*', (rota) => rota.abort());
  await page.goto('/links/');
  await page.locator('[data-r="ig-contato"]').click();
  await page.waitForFunction(() => window.splashDone === true);
  await expect(page.locator('.contact-heading')).toBeInViewport();
});

test('tema escolhido aqui vale na home; idioma troca o texto', async ({ page }) => {
  await page.goto('/links/');
  await page.locator('#lkTema').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('#lkIdioma').click();
  await expect(page.locator('.lk-item--principal .lk-titulo')).toHaveText(/Portfolio/);
  await page.goto('/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
