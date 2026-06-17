const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  page.on('response', async (r) => {
    if (r.url().includes('/api/auth/login')) {
      console.log(`[RESP ${r.status()}] ${r.url()}`);
      try { console.log('  body:', await r.text()); } catch {}
    }
  });
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) console.log('[NAV]', f.url());
  });

  await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
  console.log('=== Submit ===');
  await page.locator('input#email').fill('admin@moodle-opensource.local');
  await page.locator('input#password').fill('Admin123!');
  const beforeUrl = page.url();
  console.log('URL antes del click:', beforeUrl);
  await page.click('button[type="submit"]');
  await page.waitForTimeout(3000);
  console.log('URL 3s después del click:', page.url());
  // Verificar localStorage
  const ls = await page.evaluate(() => {
    const s = localStorage.getItem('moodle_opensource_auth');
    return s ? JSON.parse(s) : null;
  });
  console.log('localStorage auth state:', ls ? { hasUser: !!ls.user, userEmail: ls.user?.email, hasAccess: !!ls.accessToken } : 'empty');
  await page.screenshot({ path: 'smoke-after-login.png' });
  await browser.close();
}

main().catch((e) => { console.error('FAIL:', e); process.exit(1); });
