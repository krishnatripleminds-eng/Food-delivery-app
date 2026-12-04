const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  console.log('=== Testing Partner Dashboard Pages ===\n');

  try {
    // First, try to sign in as merchant
    console.log('--- Attempting Merchant Sign In ---');
    await page.goto('http://localhost:3000/login?role=merchant&continue=partner', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    // Check if there's a demo/test account we can use
    // Try common test credentials
    const inputs = await page.locator('input').all();
    console.log('Found', inputs.length, 'input fields');
    
    for (const input of inputs) {
      const type = await input.getAttribute('type');
      const placeholder = await input.getAttribute('placeholder');
      const name = await input.getAttribute('name');
      console.log('  Input:', { type, placeholder, name });
    }

    // Try to find and fill phone/email field
    const phoneInput = page.locator('input[placeholder*="Mobile"], input[placeholder*="mobile"], input[name="phone"], input[type="tel"]').first();
    const emailInput = page.locator('input[type="email"], input[name="email"]').first();
    
    if (await phoneInput.count() > 0) {
      console.log('Found phone input, trying demo credentials...');
      await phoneInput.fill('9999999999');
    } else if (await emailInput.count() > 0) {
      console.log('Found email input, trying demo credentials...');
      await emailInput.fill('merchant@demo.com');
    }

    const passwordInput = page.locator('input[type="password"]').first();
    if (await passwordInput.count() > 0) {
      await passwordInput.fill('demo123');
    }

    const submitBtn = page.locator('button[type="submit"]').first();
    if (await submitBtn.count() > 0) {
      await submitBtn.click();
      await page.waitForTimeout(3000);
    }

    // Check where we ended up
    const currentUrl = page.url();
    console.log('After login attempt, URL:', currentUrl);

    if (currentUrl.includes('/partner') && !currentUrl.includes('login')) {
      console.log('\n=== Successfully logged in! Testing dashboard pages ===\n');
      
      // Test Overview page
      console.log('--- Overview Page ---');
      await page.goto('http://localhost:3000/partner', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const overviewTitle = await page.locator('h1').first().textContent();
      console.log('Overview title:', overviewTitle);
      
      // Check for light theme
      const panelBg = await page.evaluate(() => {
        const panel = document.querySelector('.panel, [class*="panel"]');
        return panel ? getComputedStyle(panel).backgroundColor : 'none';
      });
      console.log('Panel background:', panelBg);

      // Test Menu page
      console.log('\n--- Menu Page ---');
      await page.goto('http://localhost:3000/partner/menu', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const menuTitle = await page.locator('h1, h2').first().textContent();
      console.log('Menu title:', menuTitle);

      // Test Categories page
      console.log('\n--- Categories Page ---');
      await page.goto('http://localhost:3000/partner/menu/categories', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const catTitle = await page.locator('h1, h2').first().textContent();
      console.log('Categories title:', catTitle);

      // Test Items page
      console.log('\n--- Items Page ---');
      await page.goto('http://localhost:3000/partner/menu/items', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const itemsTitle = await page.locator('h1, h2').first().textContent();
      console.log('Items title:', itemsTitle);

      // Test Profile page
      console.log('\n--- Profile Page ---');
      await page.goto('http://localhost:3000/partner/profile', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const profileTitle = await page.locator('h1, h2').first().textContent();
      console.log('Profile title:', profileTitle);

      // Test Locations page
      console.log('\n--- Locations Page ---');
      await page.goto('http://localhost:3000/partner/locations', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const locTitle = await page.locator('h1, h2').first().textContent();
      console.log('Locations title:', locTitle);

      // Test Orders page
      console.log('\n--- Orders Page ---');
      await page.goto('http://localhost:3000/partner/orders', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const ordersTitle = await page.locator('h1, h2').first().textContent();
      console.log('Orders title:', ordersTitle);

      // Test Settings page
      console.log('\n--- Settings Page ---');
      await page.goto('http://localhost:3000/partner/settings', { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      
      const settingsTitle = await page.locator('h1, h2').first().textContent();
      console.log('Settings title:', settingsTitle);

      // Take final screenshot
      await page.screenshot({ path: 'partner-dashboard-auth.png', fullPage: true });
      console.log('\nScreenshot saved: partner-dashboard-auth.png');

    } else {
      console.log('Could not log in. Current URL:', currentUrl);
      console.log('Testing pages without auth (will show login redirect)...');
      
      const pages = [
        { url: '/partner', name: 'Overview' },
        { url: '/partner/menu', name: 'Menu' },
        { url: '/partner/menu/categories', name: 'Categories' },
        { url: '/partner/menu/items', name: 'Items' },
        { url: '/partner/profile', name: 'Profile' },
        { url: '/partner/locations', name: 'Locations' },
        { url: '/partner/orders', name: 'Orders' },
        { url: '/partner/settings', name: 'Settings' },
      ];

      for (const p of pages) {
        console.log(`\n--- ${p.name} Page (unauthenticated) ---`);
        await page.goto(`http://localhost:3000${p.url}`, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(1500);
        
        const title = await page.locator('h1, h2').first().textContent().catch(() => 'N/A');
        console.log('Title:', title);
        
        const currentUrl = page.url();
        console.log('URL:', currentUrl);
      }
    }

    // Test responsive on a page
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
      await page.waitForTimeout(300);
      
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const hasOverflow = bodyWidth > vp.width;
      console.log(`${vp.name} (${vp.width}x${vp.height}): body width = ${bodyWidth}, overflow = ${hasOverflow ? 'YES' : 'NO'}`);
    }

  } catch (error) {
    console.error('Error during test:', error.message);
    await page.screenshot({ path: 'partner-dashboard-error.png', fullPage: true });
  }

  await browser.close();
  console.log('\n=== Test Completed ===');
})();