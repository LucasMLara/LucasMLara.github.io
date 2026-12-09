// Configuração do Playwright Test. Rode com: npm run test:e2e
// Relatório HTML depois de rodar: npx playwright show-report
// Para ASSISTIR os testes devagar (PowerShell):
//   $env:SLOWMO=700; npx playwright test resiliencia --headed --project=desktop --workers=1
import { defineConfig, devices } from '@playwright/test';

const SLOWMO = Number(process.env.SLOWMO || 0); // ms de pausa entre cada ação

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: SLOWMO ? 120_000 : 30_000,
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure', // em falha, guarda um "replay" navegável do teste
    screenshot: 'only-on-failure',
    launchOptions: { slowMo: SLOWMO },
  },
  // sobe o servidor estático antes dos testes e derruba no fim
  webServer: {
    command: 'node tests/e2e/servidor.mjs',
    url: 'http://localhost:4173/index.html',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
