const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  page.on('console', (msg) => console.log(`[browser ${msg.type()}]`, msg.text()));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message, e.stack));
  page.on('requestfailed', (r) => console.log('[reqfail]', r.url(), r.failure()?.errorText));
  page.on('response', (r) => {
    if (r.status() >= 400) {
      console.log(`[HTTP ${r.status()}]`, r.url());
    }
  });

  console.log('=== Abriendo Homepage ===');
  try {
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 10000 });
  } catch (e) {
    console.log('Error de carga de página:', e.message);
  }
  
  await page.waitForTimeout(1000);
  const html = await page.content();
  console.log('HTML length:', html.length);
  await page.screenshot({ path: 'scratch/blank-debug.png' });
  await browser.close();
}

main().catch(console.error);
