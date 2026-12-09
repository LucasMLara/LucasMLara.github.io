// Funções compartilhadas pelos testes.

/**
 * Abre a home pulando a animação da logo na splash.
 * addInitScript roda ANTES de qualquer script da página, em toda navegação:
 * aqui marcamos a splash como já vista, como numa segunda visita.
 */
export async function abrirHome(page, url = '/index.html') {
  await page.addInitScript(() => sessionStorage.setItem('splashSeen', '1'));
  await page.goto(url);
  // o site publica window.splashDone quando a splash sai (script.js)
  await page.waitForFunction(() => window.splashDone === true);
}

/**
 * Junta erros de console e exceções da página para checar no fim do teste.
 * Use: const erros = vigiarConsole(page); ... expect(erros).toEqual([]);
 */
export function vigiarConsole(page) {
  const erros = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') erros.push(msg.text());
  });
  page.on('pageerror', (erro) => erros.push(erro.message));
  return erros;
}

/** Rola sem a animação de scroll suave do CSS (deixa os testes determinísticos). */
export async function rolarAte(page, seletor) {
  await page.evaluate((sel) => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelector(sel).scrollIntoView({ block: 'center' });
  }, seletor);
}
