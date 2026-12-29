import { test, expect } from '@playwright/test';

// a entrada só anima na primeira visita da sessão, por isso não usa abrirHome()
test('primeira visita: o wordmark pousa no menu e a splash some', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#splash.voando')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('.nav-brand')).toHaveCSS('opacity', '1');
});

test('reduced-motion: sem voo, a marca do menu fica visível o tempo todo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => window.splashDone === true);
  await expect(page.locator('#splash.voando')).toHaveCount(0);
  await expect(page.locator('.nav-brand')).toHaveCSS('opacity', '1');
});
