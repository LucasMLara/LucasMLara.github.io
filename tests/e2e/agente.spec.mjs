// "Pergunte ao meu agente" sem gastar API.
// Técnica principal: page.route() intercepta a chamada para a Netlify Function
// e devolve uma resposta falsa (mock). Assim dá para testar sucesso, botões de
// contratação e erros sem chave nem custo.
import { test, expect } from '@playwright/test';
import { abrirHome, rolarAte } from './ajuda.mjs';

const ENDPOINT = '**/.netlify/functions/agente';

test.beforeEach(async ({ page }) => {
  await abrirHome(page);
  await rolarAte(page, '#agente');
});

test('chip envia a pergunta e a resposta aparece', async ({ page }) => {
  let corpoEnviado;
  await page.route(ENDPOINT, async (route) => {
    corpoEnviado = route.request().postDataJSON();
    await route.fulfill({ json: { resposta: 'O Lucas construiu o Beaufy.', contratar: false } });
  });

  await page.locator('.ag-chip').first().click();

  // a resposta é "digitada"; toContainText espera até o texto completo aparecer
  await expect(page.locator('.ag-line--bot').last()).toContainText('O Lucas construiu o Beaufy.');
  expect(corpoEnviado.lang).toBe('pt');
  expect(corpoEnviado.mensagens.at(-1)).toEqual({ role: 'user', content: 'O que você já construiu com IA?' });
  await expect(page.locator('#agCta')).toBeHidden();
});

test('interesse em contratar mostra currículo, LinkedIn e e-mail', async ({ page }) => {
  await page.route(ENDPOINT, (route) => route.fulfill({
    json: { resposta: 'Ele está aberto a vagas CLT ou PJ.', contratar: true },
  }));

  await page.fill('#agInput', 'Queremos contratar o Lucas');
  await page.press('#agInput', 'Enter');

  const cta = page.locator('#agCta');
  await expect(cta).toBeVisible();
  await expect(cta.getByRole('link', { name: /LinkedIn/ })).toBeVisible();
  await expect(cta.getByRole('link', { name: 'lucasml@live.com' })).toHaveAttribute('href', 'mailto:lucasml@live.com');
});

test('histórico vai junto na segunda pergunta', async ({ page }) => {
  const corpos = [];
  await page.route(ENDPOINT, async (route) => {
    corpos.push(route.request().postDataJSON());
    await route.fulfill({ json: { resposta: `resposta ${corpos.length}`, contratar: false } });
  });

  for (const pergunta of ['primeira', 'segunda']) {
    await page.fill('#agInput', pergunta);
    await page.press('#agInput', 'Enter');
    await expect(page.locator('#agSend')).toBeEnabled();
  }
  expect(corpos[1].mensagens.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
});

test('erro 429 mostra mensagem amigável e libera o campo', async ({ page }) => {
  await page.route(ENDPOINT, (route) => route.fulfill({
    status: 429, json: { erro: 'Muitas perguntas em pouco tempo.' },
  }));

  await page.fill('#agInput', 'oi');
  await page.press('#agInput', 'Enter');

  await expect(page.locator('.ag-line--erro').last()).toContainText('Muitas perguntas');
  await expect(page.locator('#agSend')).toBeEnabled();
});

test('limite de 20 perguntas por sessão é aplicado no navegador', async ({ page }) => {
  let chamadas = 0;
  await page.route(ENDPOINT, (route) => { chamadas += 1; return route.fulfill({ json: { resposta: 'ok' } }); });
  await page.evaluate(() => sessionStorage.setItem('agentePerguntas', '20'));

  await page.fill('#agInput', 'mais uma');
  await page.press('#agInput', 'Enter');

  await expect(page.locator('.ag-line--erro').last()).toContainText('limite de 20 perguntas');
  expect(chamadas).toBe(0); // nem chegou a chamar a function
});
