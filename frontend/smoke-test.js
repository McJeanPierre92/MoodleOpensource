const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => {
    if (!r.url().includes('favicon')) errors.push('reqfail: ' + r.url() + ' ' + (r.failure()?.errorText || ''));
  });
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 400) {
      errors.push(`HTTP ${r.status()} ${r.url()}`);
    }
  });

  // 1. Home
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'smoke-1-home.png' });
  const homeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  console.log('[1] home body bg =', homeBg);

  // 2. Login
  await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
  await page.locator('input#email').fill('admin@moodle-opensource.local');
  await page.locator('input#password').fill('Admin123!');
  await page.screenshot({ path: 'smoke-2-login.png' });
  await page.click('button[type="submit"]');
  // Esperar que la URL cambie y que network esté idle
  await page.waitForURL((url) => url.toString().endsWith('/dashboard'), { timeout: 15000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500); // para que se hidrate el useEffect
  await page.screenshot({ path: 'smoke-3-dashboard.png' });
  const dashH1 = await page.locator('h1').first().textContent();
  const dashBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  console.log('[3] dashboard H1 =', dashH1, '· body bg =', dashBg);

  // 3. Verificar AppShell (navbar con campana y avatar)
  const bellExists = await page.locator('a[aria-label="Notificaciones"]').count();
  const themeBtnExists = await page.locator('button[aria-label="Cambiar tema"]').count();
  const userMenuExists = await page.locator('button:has(div.rounded-full)').count();
  console.log('[3] navbar bell:', bellExists, '· theme btn:', themeBtnExists, '· user menu:', userMenuExists);

  // 4. Dark mode toggle
  await page.click('button[aria-label="Cambiar tema"]');
  await page.waitForTimeout(400);
  const dataTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  console.log('[4] data-theme =', dataTheme, '· dark bg =', darkBg);
  await page.screenshot({ path: 'smoke-4-dashboard-dark.png' });

  // 5. Toggle back + ir a courses
  await page.click('button[aria-label="Cambiar tema"]');
  await page.waitForTimeout(300);
  await page.goto('http://localhost:3000/courses', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'smoke-5-courses.png' });
  console.log('[5] courses page rendered, H1 =', await page.locator('h1').first().textContent());

  // 6. Click en el primer curso
  const firstLink = page.locator('a[href^="/courses/"]').first();
  if (await firstLink.count() > 0) {
    const href = await firstLink.getAttribute('href');
    await firstLink.click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'smoke-6-course-detail.png' });
    console.log('[6] course detail:', await page.locator('h1').first().textContent());

    // 7. Si hay botón "Gestionar contenido" (canManage), entrar al learn
    const learnBtn = page.locator('a:has-text("Gestionar contenido")');
    if (await learnBtn.count() > 0) {
      await learnBtn.first().click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'smoke-7-learn.png' });
      console.log('[7] learn page H1:', await page.locator('h1').first().textContent());
    }
  }

  console.log('\n=== Resumen ===');
  console.log('Errores en consola:', errors.length);
  if (errors.length > 0) {
    errors.slice(0, 10).forEach((e, i) => console.log(`  [${i}] ${e}`));
  }
  await browser.close();
}

main().catch((e) => { console.error('FAIL:', e); process.exit(1); });
