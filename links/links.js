/* Página /links: tema (compartilhado com a home), idioma e contagem de cliques. */
const raiz = document.documentElement;
const btnTema = document.getElementById('lkTema');
const btnIdioma = document.getElementById('lkIdioma');

function rotular() {
  const pt = raiz.getAttribute('data-lang') === 'pt';
  btnIdioma.textContent = pt ? 'EN' : 'PT';
  btnIdioma.setAttribute('aria-label', pt ? 'EN, switch to English' : 'PT, mudar para português');
  btnTema.setAttribute('aria-label', pt ? 'Trocar tema' : 'Toggle theme');
}

btnTema.addEventListener('click', () => {
  const proximo = raiz.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  raiz.classList.add('theme-transitioning');
  raiz.setAttribute('data-theme', proximo);
  try { localStorage.setItem('theme', proximo); } catch (e) { /* sem storage: vale só nesta visita */ }
  setTimeout(() => raiz.classList.remove('theme-transitioning'), 300);
});

btnIdioma.addEventListener('click', () => {
  const proximo = raiz.getAttribute('data-lang') === 'pt' ? 'en' : 'pt';
  raiz.setAttribute('data-lang', proximo);
  raiz.setAttribute('lang', proximo === 'pt' ? 'pt-BR' : 'en');
  rotular();
});

rotular();

/* Contagem pelo encurtador: o link vai direto ao destino e /r/<slug> é chamado em paralelo.
   Se o encurtador cair ou o slug não existir, o clique funciona do mesmo jeito.
   redirect manual = registra o clique sem baixar o destino;
   keepalive = a chamada termina mesmo saindo da página. */
document.querySelectorAll('a[data-r]').forEach((link) => {
  link.addEventListener('click', () => {
    fetch(`/r/${link.dataset.r}`, { redirect: 'manual', keepalive: true, cache: 'no-store' })
      .catch(() => {});
  });
});
