// Hero WebGL: modo 3D quando dá, fallback estático quando não dá.
// Técnicas: page.evaluate (ler estado da página), addInitScript (alterar o
// navegador antes de carregar) e emulateMedia (simular preferências do sistema).
import { test, expect } from '@playwright/test';
import { abrirHome, vigiarConsole } from './ajuda.mjs';

test('hero entra no modo WebGL e não gera erros', async ({ page }) => {
  const erros = vigiarConsole(page);
  await abrirHome(page);

  // hero-webgl.js expõe window.heroStatus para diagnóstico
  const status = await page.evaluate(() => window.heroStatus);

  // Em máquinas/CI sem GPU o Chromium headless pode não ter WebGL2:
  // nesse caso o fallback é o comportamento CORRETO, então o teste só registra.
  test.skip(status.modo === 'fallback', `sem WebGL neste ambiente (${status.motivo})`);

  expect(status.modo).toBe('webgl');
  expect(status.pontos).toBeGreaterThan(10_000);
  await expect(page.locator('html')).toHaveClass(/hero-webgl/);
  expect(erros).toEqual([]);
});

test('sem WebGL, cai no fallback: foto estática, título fixo e sem pin', async ({ page }) => {
  // getContext('webgl2') passa a devolver null, como num navegador sem suporte
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(tipo, ...resto) {
      return /webgl/.test(tipo) ? null : original.call(this, tipo, ...resto);
    };
  });
  await abrirHome(page);

  await expect.poll(() => page.evaluate(() => window.heroStatus.modo)).toBe('fallback');
  expect(await page.evaluate(() => window.heroStatus.motivo)).toBe('sem-webgl');
  await expect(page.locator('html')).toHaveClass(/hero-static/);
  await expect(page.locator('.hero-photo img')).toBeVisible();
  await expect(page.locator('.title-l3')).toBeHidden();

  // o Three.js nem deve ser baixado no fallback
  const baixouThree = await page.evaluate(() => performance.getEntriesByType('resource')
    .some((r) => r.name.includes('three')));
  expect(baixouThree).toBe(false);

  // e nenhum ScrollTrigger com pin
  const pins = await page.evaluate(() => window.ScrollTrigger.getAll().filter((t) => t.pin).length);
  expect(pins).toBe(0);
});

test('prefers-reduced-motion desliga a cena', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirHome(page);
  await expect.poll(() => page.evaluate(() => window.heroStatus.motivo)).toBe('reduced-motion');
});
