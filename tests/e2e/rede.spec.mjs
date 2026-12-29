// Cena de rede que abre a seção do agente (rede.js).
// Técnica: ler window.redeStatus, que o script publica, em vez de comparar pixels.
import { test, expect } from '@playwright/test';
import { abrirHome, vigiarConsole } from './ajuda.mjs';

/** Rola até `telas` alturas de tela depois do início da seção do agente. */
const rolarNaCena = (page, telas) => page.evaluate((n) => {
  document.documentElement.style.scrollBehavior = 'auto';
  const topo = document.getElementById('agente').getBoundingClientRect().top + window.scrollY;
  window.scrollTo(0, topo + n * window.innerHeight);
}, telas);
const status = (page) => page.evaluate(() => window.redeStatus);

test('frames só baixam perto da seção e avançam e voltam com o scroll', async ({ page }) => {
  const erros = vigiarConsole(page);
  await abrirHome(page);
  expect((await status(page)).carregados).toBe(0);

  await rolarNaCena(page, 0);
  await expect.poll(async () => (await status(page)).carregados).toBe(65);
  await rolarNaCena(page, 1.4);
  await expect.poll(async () => (await status(page)).frame).toBe(64);
  await rolarNaCena(page, 0);
  await expect.poll(async () => (await status(page)).frame).toBeLessThan(20);
  expect(erros).toEqual([]);
});

test('link "Agente" do menu para com o chat na tela, depois da animação', async ({ page }) => {
  await abrirHome(page);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelector('a[href="#agente"]').click();
  });
  await expect(page.locator('.ag-bar')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#agInput')).toBeInViewport();
});

test('reduced-motion: imagem parada, sem baixar os frames', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirHome(page);
  await rolarNaCena(page, 0);
  expect(await status(page)).toEqual({ modo: 'parada', motivo: 'reduced-motion' });
  await expect(page.locator('#agente h2')).toBeVisible();
  const frames = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('/Images/rede/')).length);
  expect(frames).toBeLessThanOrEqual(1);
});
