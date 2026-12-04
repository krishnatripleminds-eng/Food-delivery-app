const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const viewports = [
    { width: 1440, height: 900, name: 'desktop-1440' },
    { width: 1280, height: 800, name: 'desktop-1280' },
    { width: 1024, height: 768, name: 'tablet-1024' },
    { width: 768, height: 1024, name: 'tablet-768' },
    { width: 425, height: 932, name: 'mobile-425' },
    { width: 390, height: 844, name: 'mobile-390' },
  ];
  
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('http://localhost:3000/partner', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `partner-before-${vp.name}.png`, fullPage: true });
    console.log(`Screenshot saved: partner-before-${vp.name}.png`);
  }
  
  // Also capture profile and locations pages
  const routes = ['/partner/profile', '/partner/locations', '/partner/onboarding'];
  for (const route of routes) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://localhost:3000${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    const name = route.replace('/', '-').replace('/', '-');
    await page.screenshot({ path: `partner-before${name}.png`, fullPage: true });
    console.log(`Screenshot saved: partner-before${name}.png`);
  }
  
  await browser.close();
})();