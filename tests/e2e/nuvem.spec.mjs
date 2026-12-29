import { test, expect } from '@playwright/test';

const irParaAgente = (page) => page.evaluate(() => {
  document.getElementById('agente').scrollIntoView({ behavior: 'instant' });
});

test('nuvem só liga quando a seção do agente chega perto e não cobre o chat', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.splashDone === true);
  expect(await page.evaluate(() => window.nuvemStatus)).toBe('desligada');
  await irParaAgente(page);
  // sem GPU de verdade o vigia pode desligar a nuvem ou o WebGL2 pode faltar
  await page.waitForFunction(() => window.nuvemStatus !== 'desligada');
  expect(['ligada', 'fps-baixo', 'sem-webgl']).toContain(await page.evaluate(() => window.nuvemStatus));
  await page.locator('#agInput').click();
  await expect(page.locator('#agInput')).toBeFocused();
  // cada tecla dá um tranco na nuvem (se o WebGL2 existir) e o texto entra normal
  await page.keyboard.type('oi!');
  await expect(page.locator('#agInput')).toHaveValue('oi!');
  if (await page.evaluate(() => window.nuvemStatus) !== 'sem-webgl') {
    await expect(page.locator('#agNuvem')).toHaveAttribute('data-trancos', '3');
  }
});

test('com movimento reduzido a nuvem não liga', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await irParaAgente(page);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.nuvemStatus)).toBe('desligada');
  await expect(page.locator('#agNuvem')).not.toHaveClass(/ativa/);
});
