const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  page.on('console', (msg) => console.log(`[browser ${msg.type()}]`, msg.text()));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('requestfailed', (r) => console.log('[reqfail]', r.url(), r.failure()?.errorText));

  console.log('=== Abro /login ===');
  await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
  await page.locator('input#email').fill('admin@moodle-opensource.local');
  await page.locator('input#password').fill('Admin123!');
  console.log('=== Click submit ===');
  const navPromise = page.waitForURL((url) => !url.toString().includes('/login'), { timeout: 8000 }).catch((e) => 'timeout');
  await page.click('button[type="submit"]');
  const result = await navPromise;
  console.log('=== Resultado navegación:', result, '===');
  console.log('URL actual:', page.url());
  const styles = await page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    const computedRoot = getComputedStyle(root);
    const computedBody = getComputedStyle(body);
    return {
      dataTheme: root.getAttribute('data-theme'),
      bgBaseVar: computedRoot.getPropertyValue('--bg-base').trim(),
      textPrimaryVar: computedRoot.getPropertyValue('--text-primary').trim(),
      bodyBg: computedBody.backgroundColor,
      bodyColor: computedBody.color,
    };
  });
  console.log('Styles computed in browser:', styles);
  console.log('=== Navego al curso directamente ===');
  await page.goto('http://localhost:3000/courses/af6c471e-befd-4095-a028-6606f1415589', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  console.log('H1 del curso:', await page.locator('h1').first().textContent());
  await page.screenshot({ path: 'smoke-debug-course.png' });
  await browser.close();
}

main().catch((e) => { console.error('FAIL:', e); process.exit(1); });
