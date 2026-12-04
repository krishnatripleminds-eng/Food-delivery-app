const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Test different role signup pages
  const roles = [
    { role: 'customer', name: 'customer' },
    { role: 'merchant', name: 'merchant' },
    { role: 'admin', name: 'admin' },
    { role: 'delivery', name: 'delivery' },
  ];
  
  for (const r of roles) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://localhost:3000/signup?role=${r.role}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `partner-final-signup-${r.name}.png`, fullPage: true });
    console.log(`Screenshot saved: partner-final-signup-${r.name}.png`);
    
    // Check the heading text
    const heading = await page.locator('h1').textContent();
    console.log(`Role ${r.role} signup heading: ${heading}`);
  }
  
  await browser.close();
})();