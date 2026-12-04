const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('=== Testing Partner Page Light Theme ===\n');

  try {
    // Test 1: Partner landing page
    console.log('--- Partner Landing Page ---');
    await page.goto('http://localhost:3000/partner', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    const landingTitle = await page.locator('h1').first().textContent();
    console.log('Landing title:', landingTitle);

    // Check for light theme colors
    const bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    console.log('Body background color:', bgColor);

    // Test 2: Partner login page
    console.log('\n--- Partner Login Page ---');
    await page.goto('http://localhost:3000/login?role=merchant&continue=partner', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    const loginHeading = await page.locator('h1').first().textContent();
    console.log('Login heading:', loginHeading);

    // Check form styling
    const inputBg = await page.evaluate(() => {
      const input = document.querySelector('input');
      return input ? getComputedStyle(input).backgroundColor : 'none';
    });
    console.log('Input background:', inputBg);

    // Test 3: Partner dashboard (will redirect to login)
    console.log('\n--- Partner Dashboard (auth required) ---');
    await page.goto('http://localhost:3000/partner', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    const currentUrl = page.url();
    console.log('Current URL:', currentUrl);

    // Check if we're on login page
    if (currentUrl.includes('login')) {
      console.log('Redirected to login as expected');
    }

    // Take screenshot
    await page.screenshot({ path: 'partner-light-theme.png', fullPage: true });
    console.log('\nScreenshot saved: partner-light-theme.png');

    // Test responsive
    console.log('\n--- Responsive Testing ---');
    const viewports = [
      { width: 1440, height: 900, name: 'Desktop' },
      { width: 1024, height: 768, name: 'Tablet Landscape' },
      { width: 768, height: 1024, name: 'Tablet Portrait' },
      { width: 425, height: 932, name: 'Mobile' },
      { width: 375, height: 812, name: 'Mobile (iPhone SE)' },
      { width: 320, height: 568, name: 'Mobile (Small)' },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(500);
      
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const hasOverflow = bodyWidth > vp.width;
      console.log(`${vp.name} (${vp.width}x${vp.height}): body width = ${bodyWidth}, overflow = ${hasOverflow ? 'YES' : 'NO'}`);
    }

  } catch (error) {
    console.error('Error during test:', error.message);
    await page.screenshot({ path: 'partner-error.png', fullPage: true });
  }

  await browser.close();
  console.log('\n=== Test Completed ===');
})();