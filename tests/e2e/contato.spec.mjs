// Formulário de contato: validação e prévia ao vivo.
// Técnicas: locators por papel/label (getByLabel), asserções que esperam
// sozinhas (toHaveText, toBeFocused) e escape de texto na prévia.
import { test, expect } from '@playwright/test';
import { abrirHome, rolarAte } from './ajuda.mjs';

test.beforeEach(async ({ page }) => {
  await abrirHome(page);
  await rolarAte(page, '#contact');
});

test('envio vazio mostra erro e foca o primeiro campo', async ({ page }) => {
  await page.locator('.ct-submit').click();
  await expect(page.locator('#ctErro')).toHaveText('Preencha o seu nome.');
  await expect(page.locator('#ctNome')).toBeFocused();
  await expect(page.locator('#ctNome')).toHaveAttribute('aria-invalid', 'true');
});

test('e-mail inválido é recusado', async ({ page }) => {
  await page.fill('#ctNome', 'Ana');
  await page.fill('#ctEmail', 'isso-nao-e-email');
  await page.fill('#ctTexto', 'Vaga X');
  await page.locator('.ct-submit').click();
  await expect(page.locator('#ctErro')).toHaveText('Informe um e-mail válido.');
  await expect(page.locator('#ctEmail')).toBeFocused();
});

test('prévia mostra a mensagem como objeto JS, com aspas e quebras escapadas', async ({ page }) => {
  await page.fill('#ctNome', 'Ana Recrutadora');
  await page.fill('#ctTexto', 'Vaga "Front-end"\nremoto');
  await expect(page.locator('#pvNome')).toHaveText('"Ana Recrutadora"');
  await expect(page.locator('#pvTexto')).toHaveText('"Vaga \\"Front-end\\"\\nremoto"');
});
