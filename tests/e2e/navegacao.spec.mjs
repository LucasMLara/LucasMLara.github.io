// Idioma, tema, teclado e menu mobile.
// Técnicas: keyboard.press('Tab') para ordem de foco, getByRole com nome
// acessível e test.skip por projeto (desktop x mobile).
import { test, expect } from '@playwright/test';
import { abrirHome } from './ajuda.mjs';

test('trocar idioma troca textos, lang e o rótulo do botão de currículo', async ({ page }) => {
  await abrirHome(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  // o botão tem as duas versões (spans .pt/.en); o CSS esconde a do outro idioma.
  // toHaveText leria as duas, então conferimos qual está VISÍVEL.
  const cv = page.locator('.hero-cta [data-abrir-cv]');
  await expect(cv.locator('.pt')).toBeVisible();
  await expect(cv.locator('.en')).toBeHidden();

  await page.locator('#langToggle').click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 2, name: /Where I've worked/ })).toBeVisible();
  await expect(cv.locator('.en')).toHaveText('View résumé');
  await expect(cv.locator('.pt')).toBeHidden();
  // o nome acessível do botão começa pelo texto visível
  await expect(page.locator('#langToggle')).toHaveAttribute('aria-label', /^🇺🇸 EN/);
});

test('tema alterna e fica salvo', async ({ page }) => {
  await abrirHome(page);
  const antes = await page.locator('html').getAttribute('data-theme');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  const depois = await page.locator('html').getAttribute('data-theme');
  expect(depois).not.toBe(antes);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(depois);
});

test('Tab percorre o menu desktop sem entrar no menu mobile fechado', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'menu desktop só existe na tela larga');
  await abrirHome(page);
  const visitados = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    visitados.push(await page.evaluate(() => {
      const el = document.activeElement;
      return { dentroDoMenuMobile: !!el.closest('#mobileNav'), contorno: getComputedStyle(el).outlineStyle };
    }));
  }
  expect(visitados.some((v) => v.dentroDoMenuMobile)).toBe(false);
  expect(visitados.every((v) => v.contorno !== 'none')).toBe(true); // foco sempre visível
});

test('menu mobile abre, leva até a seção e fecha', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'hambúrguer só aparece no mobile');
  await abrirHome(page);
  const menu = page.locator('#mobileNav');
  await expect(menu).toBeHidden();
  await page.locator('#hamburger').click();
  await expect(menu).toBeVisible();
  await menu.getByRole('link', { name: /Agente/ }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#agente')).toBeInViewport();
});
