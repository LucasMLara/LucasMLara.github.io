/* Página /links: tema (compartilhado com a home) e idioma. */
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
