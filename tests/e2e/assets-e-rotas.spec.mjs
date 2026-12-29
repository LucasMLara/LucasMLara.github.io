// Nenhum asset quebrado e as rotas antigas continuam de pé.
// Técnica: coletar URLs do DOM e conferir cada uma com o request da própria
// fixture (page.request), que faz HTTP sem abrir aba.
import { test, expect } from '@playwright/test';

const PAGINAS = ['/index.html', '/beaufy/'];

for (const pagina of PAGINAS) {
  test(`assets locais de ${pagina} respondem 200`, async ({ page }) => {
    await page.goto(pagina);
    const urls = await page.evaluate(() => {
      const lista = new Set();
      document.querySelectorAll('[src], [href], [srcset]').forEach((el) => {
        if (el.getAttribute('src')) lista.add(el.src);
        if (el.getAttribute('href')) lista.add(el.href);
        (el.getAttribute('srcset') || '').split(',').filter(Boolean).forEach((item) => {
          lista.add(new URL(item.trim().split(' ')[0], location.href).href);
        });
      });
      // só o que é deste site, sem âncoras (#secao) nem mailto/https externos
      return [...lista].filter((u) => u.startsWith(location.origin) && !u.includes('#'));
    });

    // garante que a coleta achou algo (a página do case tem poucos assets: CSS, favicon, links)
    expect(urls.length).toBeGreaterThan(0);
    const quebrados = [];
    for (const url of urls) {
      const resposta = await page.request.get(url);
      if (resposta.status() >= 400) quebrados.push(`${resposta.status()} ${url}`);
    }
    expect(quebrados).toEqual([]);
  });
}

test('assets carregados pelo hero existem', async ({ request }) => {
  const arquivos = [
    '/hero-webgl.js',
    '/nuvem.js',
    '/Images/hero/retrato.webp',
    '/Images/hero/retrato-800.webp',
    '/Images/hero/mascara.webp',
    '/Images/hero/profundidade.webp',
    '/curriculo-lucas-lara.pdf',
    '/curriculo-lucas-lara-en.pdf',
  ];
  for (const arquivo of arquivos) {
    const resposta = await request.get(arquivo);
    expect(resposta.status(), arquivo).toBe(200);
  }
});

test('rotas que não podem quebrar continuam abrindo', async ({ page }) => {
  for (const [rota, titulo] of [
    ['/encurtador/', /Encurtador/],
    ['/encurtador/nao-encontrado', /não encontrado/i],
    ['/onboarding/', /Onboarding/],
    ['/beaufy/', /Beaufy/],
  ]) {
    const resposta = await page.goto(rota);
    expect(resposta.status(), rota).toBe(200);
    await expect(page, rota).toHaveTitle(titulo);
  }
});
