const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Capture console messages
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

  console.log('=== Testing Admin Service Zones Page (Debug) ===\n');

  try {
    await page.goto('http://localhost:3000/admin/service-zones', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(5000);

    // Check if the component is in the React tree
    const reactTree = await page.evaluate(() => {
      // Find all elements with data-reactroot or similar
      const elements = document.querySelectorAll('[data-reactroot], [data-reactid]');
      return elements.length;
    });
    console.log('React elements found:', reactTree);

    // Check for the map panel div
    const mapPanel = await page.evaluate(() => {
      const panel = document.querySelector('.service-zones-map-panel');
      if (!panel) return 'Panel not found';
      return {
        found: true,
        children: panel.children.length,
        innerHTML: panel.innerHTML.substring(0, 500),
      };
    });
    console.log('Map panel:', JSON.stringify(mapPanel, null, 2));

    // Check for any error boundaries
    const errorElements = await page.evaluate(() => {
      return document.querySelectorAll('[class*="error"], [class*="Error"]').length;
    });
    console.log('Error elements:', errorElements);

  } catch (error) {
    console.error('Error during test:', error.message);
  }

  await browser.close();
  console.log('\n=== Test Completed ===');
})();