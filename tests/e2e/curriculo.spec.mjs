// Currículo em modal (<dialog>): abrir, abas PT/EN, fechar e link direto.
// Técnicas: getByRole('dialog'), toBeFocused depois de fechar (foco volta),
// expect.poll para imagens lazy e navegação por hash (#curriculo).
import { test, expect } from '@playwright/test';
import { abrirHome, rolarAte } from './ajuda.mjs';

test('botão do hero abre o modal sem rolar a página', async ({ page }) => {
  await abrirHome(page);
  const scrollAntes = await page.evaluate(() => window.scrollY);
  await page.locator('.hero-cta [data-abrir-cv]').click();

  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollAntes);
  await expect(page.locator('html')).toHaveClass(/cv-aberto/);
});

test('abre em português com as 2 páginas carregadas e links do PDF', async ({ page }) => {
  await abrirHome(page);
  await page.locator('.hero-cta [data-abrir-cv]').click();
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

test('abas: clique e setas do teclado trocam idioma e PDF', async ({ page }) => {
  await abrirHome(page);
  await page.locator('.hero-cta [data-abrir-cv]').click();

  await page.getByRole('tab', { name: 'English' }).click();
  await expect(page.locator('#cvPainelEn')).toBeVisible();
  await expect(page.locator('#cvPainelEn').getByRole('link', { name: 'Baixar PDF' }))
    .toHaveAttribute('href', 'curriculo-lucas-lara-en.pdf');

  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Português' })).toBeFocused();
  await expect(page.locator('#cvPainelPt')).toBeVisible();
});

test('com o site em inglês, o modal abre na aba English', async ({ page }) => {
  await abrirHome(page);
  await page.locator('#langToggle').click();
  await page.locator('.hero-cta [data-abrir-cv]').click();
  await expect(page.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true');
});

test('Esc e o botão fechar devolvem o foco para quem abriu', async ({ page }) => {
  await abrirHome(page);
  await rolarAte(page, '#experience');
  const gatilho = page.locator('#experience [data-abrir-cv]');

  await gatilho.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(gatilho).toBeFocused();
  await expect(page.locator('html')).not.toHaveClass(/cv-aberto/);

  await gatilho.click();
  await page.getByRole('button', { name: /Fechar currículo/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('link direto /#curriculo abre o modal', async ({ page }) => {
  await abrirHome(page, '/index.html#curriculo');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('card de currículo no contato abre o modal (não baixa direto)', async ({ page }) => {
  await abrirHome(page);
  await rolarAte(page, '#contact');
  await page.locator('#contact [data-abrir-cv]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
