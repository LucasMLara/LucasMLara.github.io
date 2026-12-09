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

test('envio bem-sucedido: chama a function, mostra confirmação e limpa o formulário', async ({ page }) => {
  let enviado;
  await page.route('**/.netlify/functions/contato', async (route) => {
    enviado = route.request().postDataJSON();
    await route.fulfill({ json: { ok: true } });
  });
  await page.fill('#ctNome', 'Ana');
  await page.fill('#ctEmail', 'ana@empresa.com');
  await page.fill('#ctTexto', 'Vaga Front-end');
  await page.locator('.ct-submit').click();

  await expect(page.locator('#ctStatus')).toHaveText(/Mensagem enviada/);
  expect(enviado).toMatchObject({ nome: 'Ana', email: 'ana@empresa.com', texto: 'Vaga Front-end', lang: 'pt', empresa: '' });
  await expect(page.locator('#ctNome')).toHaveValue('');
  await expect(page.locator('#pvNome')).toHaveText('""');
});

test('se a function falhar, avisa e cai no mailto (a mensagem não se perde)', async ({ page }) => {
  await page.route('**/.netlify/functions/contato', (route) => route.fulfill({ status: 503, json: { erro: 'indisponível' } }));
  await page.fill('#ctNome', 'Ana');
  await page.fill('#ctEmail', 'ana@empresa.com');
  await page.fill('#ctTexto', 'Vaga Front-end');
  await page.locator('.ct-submit').click();
  await expect(page.locator('#ctStatus')).toHaveText(/Abrindo o seu e-mail/);
  await expect(page.locator('.ct-submit')).toBeEnabled();
});
