# Testes E2E com Playwright

Testes de ponta a ponta: abrem o site num Chromium de verdade, clicam, digitam e conferem o resultado.

## Rodar

```powershell
npm run test:e2e                         # tudo, desktop (1440px) e mobile (Pixel 7)
npx playwright test agente               # só os arquivos cujo nome contém "agente"
npx playwright test --project=mobile     # só o mobile
npx playwright test --headed             # vendo o navegador abrir
npx playwright test --ui                 # modo interativo: escolhe teste, vê cada passo, timeline
npx playwright show-report               # relatório HTML da última execução
npx playwright show-trace test-results/<pasta-do-teste>/trace.zip   # "replay" de um teste que falhou
npx playwright codegen http://localhost:4173/index.html            # grava cliques e gera código
```

O `playwright.config.mjs` sobe sozinho um servidor estático (`tests/e2e/servidor.mjs`) na porta 4173. A Netlify Function não roda nele: os testes do agente simulam a resposta.

## O que cada arquivo ensina

| Arquivo | O que testa | Técnica |
|---|---|---|
| `hero.spec.mjs` | modo WebGL, fallback sem WebGL, reduced-motion | `page.evaluate`, `addInitScript`, `emulateMedia`, `expect.poll` |
| `assets-e-rotas.spec.mjs` | nenhum 404, rotas antigas de pé | `page.request` / fixture `request` (HTTP sem aba) |
| `agente.spec.mjs` | resposta, CTA de contratação, histórico, 429, limite de sessão | `page.route` + `route.fulfill` (mock de API) |
| `contato.spec.mjs` | validação, foco, prévia escapada | `toBeFocused`, `toHaveAttribute`, `toHaveText` |
| `navegacao.spec.mjs` | idioma, tema, Tab, menu mobile | `keyboard.press`, `getByRole`, `test.skip` por projeto |
| `curriculo.spec.mjs` | modal do currículo: abrir, abas, fechar, link direto | `getByRole('dialog')`, foco que volta, `expect.poll` |
| `resiliencia.spec.mjs` | site quebrado de propósito: CDN fora, JS desligado, GPU caindo, sem `<dialog>`, 404 | `route.abort()`, `newContext({ javaScriptEnabled: false })`, `WEBGL_lose_context` |

## Conceitos que aparecem aqui

- **Locator** (`page.locator('#id')`, `page.getByRole('button', { name })`): aponta para um elemento; é avaliado na hora de usar, não na hora de criar.
- **Asserções que esperam**: `await expect(locator).toBeVisible()` tenta de novo até passar ou estourar o tempo. Por isso quase não há `waitForTimeout` nos testes.
- **Fixtures**: `{ page }`, `{ request }` chegam prontos em cada teste, isolados (cada teste ganha um navegador limpo).
- **Projetos**: o mesmo teste roda em desktop e mobile; `test.skip(cond, motivo)` pula onde não faz sentido.

## Exercícios para fixar

1. Quebre de propósito: troque o e-mail em `#agCta` no `index.html` e rode `npx playwright test agente`. Veja a mensagem de erro e o trace.
2. Escreva um teste novo: a seção Sobre mostra os 4 números (`.stat-num`) e, depois de rolar até ela, o primeiro termina em "5".
3. Use `npx playwright codegen` para gravar a navegação até o card do Beaufy e transforme o código gerado num teste que confere o link "Ver case técnico".
4. Teste o tema claro já de início com `test.use({ colorScheme: 'light' })` e confira `data-theme="light"` no `<html>`.
