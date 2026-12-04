const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('=== Testing Admin Service Zones Page ===\n');

  try {
    // Navigate to admin service zones page
    console.log('--- Navigating to Admin Service Zones ---');
    await page.goto('http://localhost:3000/admin/service-zones', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Check page title
    const title = await page.title();
    console.log('Page title:', title);

    // Check for panel heading
    const panelHeading = await page.locator('h2').first().textContent();
    console.log('Panel heading:', panelHeading);

    // Check for map canvas
    const mapCanvas = await page.locator('.service-zone-map__canvas, .service-zone-map').count();
    console.log('Map canvas found:', mapCanvas > 0);

    // Check for table
    const tableRows = await page.locator('table tbody tr').count();
    console.log('Table rows found:', tableRows);

    // Check for create zone form
    const createForm = await page.locator('input[placeholder*="Central Bangalore"]').count();
    console.log('Create zone form found:', createForm > 0);

    // Check for geocode button
    const geocodeButton = await page.locator('button:has-text("Geocode City")').count();
    console.log('Geocode button found:', geocodeButton > 0);

    // Check for legend
    const legend = await page.locator('.service-zone-map__legend').count();
    console.log('Map legend found:', legend > 0);

    // Take screenshot
    await page.screenshot({ path: 'service-zones-page.png', fullPage: true });
    console.log('\nScreenshot saved: service-zones-page.png');

    // Test responsive at different viewports
    const viewports = [
      { width: 1440, height: 900, name: 'Desktop' },
      { width: 1024, height: 768, name: 'Tablet Landscape' },
      { width: 768, height: 1024, name: 'Tablet Portrait' },
      { width: 425, height: 932, name: 'Mobile' },
      { width: 375, height: 812, name: 'Mobile (iPhone SE)' },
      { width: 320, height: 568, name: 'Mobile (Small)' },
    ];

    console.log('\n--- Responsive Testing ---');
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(1000);
      
      // Check for horizontal overflow
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const hasOverflow = bodyWidth > vp.width;
      console.log(`${vp.name} (${vp.width}x${vp.height}): body width = ${bodyWidth}, overflow = ${hasOverflow ? 'YES' : 'NO'}`);

      // Check map visibility
      const mapVisible = await page.locator('.service-zone-map').isVisible().catch(() => false);
      console.log(`  Map visible: ${mapVisible}`);
    }

  } catch (error) {
    console.error('Error during test:', error.message);
    await page.screenshot({ path: 'service-zones-error.png', fullPage: true });
  }

  await browser.close();
  console.log('\n=== Test Completed ===');
})();