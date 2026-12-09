// Seção #curriculo: abas PT/EN, prévias carregando e links do PDF.
// Técnicas: getByRole('tab'), toHaveAttribute em atributos ARIA e
// expect.poll para esperar imagens com loading="lazy".
import { test, expect } from '@playwright/test';
import { abrirHome, rolarAte } from './ajuda.mjs';

test.beforeEach(async ({ page }) => {
  await abrirHome(page);
  await rolarAte(page, '#curriculo');
});

test('abre em português com as 2 páginas carregadas e links do PDF', async ({ page }) => {
  const painel = page.locator('#cvPainelPt');
  await expect(page.getByRole('tab', { name: 'Português' })).toHaveAttribute('aria-selected', 'true');
  await expect(painel).toBeVisible();
  await expect(page.locator('#cvPainelEn')).toBeHidden();

  // imagens lazy: espera até as duas terem pixels de verdade
  await expect.poll(() => painel.locator('img').evaluateAll(
    (imgs) => imgs.filter((img) => img.complete && img.naturalWidth > 0).length,
  )).toBe(2);

  await expect(painel.getByRole('link', { name: 'Baixar PDF' })).toHaveAttribute('href', 'curriculo-lucas-lara.pdf');
  await expect(painel.getByRole('link', { name: /Abrir em nova aba/ })).toHaveAttribute('target', '_blank');
});

test('clicar em English troca o painel e o PDF', async ({ page }) => {
  await page.getByRole('tab', { name: 'English' }).click();
  await expect(page.locator('#cvPainelEn')).toBeVisible();
  await expect(page.locator('#cvPainelPt')).toBeHidden();
  await expect(page.locator('#cvPainelEn').getByRole('link', { name: 'Baixar PDF' }))
    .toHaveAttribute('href', 'curriculo-lucas-lara-en.pdf');
});

test('setas do teclado alternam as abas', async ({ page }) => {
  await page.getByRole('tab', { name: 'Português' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'English' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true');
});

test('trocar o idioma do site troca a aba do currículo', async ({ page }) => {
  await page.locator('#langToggle').click();
  await expect(page.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#cvPainelEn')).toBeVisible();
});
