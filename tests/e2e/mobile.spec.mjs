// Proteções para celulares: aparelho lento, economia de dados e cursor que não gasta bateria.
// Técnicas: simular aparelho lento travando a thread (busy-wait), sobrescrever
// navigator.connection com addInitScript e comparar projetos desktop x mobile.
import { test, expect } from '@playwright/test';
import { abrirHome } from './ajuda.mjs';

test('aparelho lento: abaixo de 24 fps o hero desliga e volta a foto', async ({ page }) => {
  test.setTimeout(45_000);
  await abrirHome(page);
  test.skip(await page.evaluate(() => window.heroStatus.modo) !== 'webgl', 'sem WebGL neste ambiente');

  // trava a thread ~90ms a cada 100ms: o rAF cai para ~10 fps, como num celular fraco
  await page.evaluate(() => {
    setInterval(() => { const t = performance.now(); while (performance.now() - t < 90) { /* trabalho falso */ } }, 100);
  });

  // intro (~2,5s) + uma janela de medição (3s)
  await expect.poll(() => page.evaluate(() => window.heroStatus.motivo), { timeout: 20_000 }).toBe('fps-baixo');
  await expect(page.locator('html')).toHaveClass(/hero-static/);
  await expect(page.locator('.hero-photo img')).toBeVisible();
});

test('modo economia de dados: nem baixa o 3D', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) });
  });
  await abrirHome(page);
  await expect.poll(() => page.evaluate(() => window.heroStatus.motivo)).toBe('economia-de-dados');
  const baixouThree = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('three')));
  expect(baixouThree).toBe(false);
});

test('cursor customizado só anima onde há mouse', async ({ page }, info) => {
  await abrirHome(page);
  await page.mouse.move(300, 300);
  await page.mouse.move(500, 400);
  await page.waitForTimeout(300);
  const anel = await page.evaluate(() => document.getElementById('cursorRing').style.left);
  if (info.project.name === 'mobile') {
    expect(anel).toBe(''); // toque: o loop do cursor nem começa
  } else {
    expect(anel).not.toBe(''); // mouse: o anel segue o ponteiro
  }
});
