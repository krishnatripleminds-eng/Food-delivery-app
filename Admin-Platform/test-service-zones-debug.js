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

    // Check for map-related elements
    const mapElements = await page.evaluate(() => {
      return {
        serviceZoneMap: document.querySelectorAll('.service-zone-map').length,
        canvas: document.querySelectorAll('.service-zone-map__canvas').length,
        realMap: document.querySelectorAll('.real-map').length,
        maptilerKey: typeof publicConfig !== 'undefined' ? publicConfig.maps?.maptilerKey : 'publicConfig not found',
      };
    });
    console.log('Map elements:', JSON.stringify(mapElements, null, 2));

    // Check for maplibre-gl
    const maplibreInfo = await page.evaluate(() => {
      try {
        return {
          maplibregl: typeof maplibregl !== 'undefined',
          map: typeof Map !== 'undefined',
        };
      } catch (e) {
        return { error: e.message };
      }
    });
    console.log('MapLibre info:', JSON.stringify(maplibreInfo, null, 2));

    // Check the map container style
    const mapContainer = await page.evaluate(() => {
      const canvas = document.querySelector('.service-zone-map__canvas');
      if (!canvas) return 'Canvas not found';
      const style = window.getComputedStyle(canvas);
      return {
        width: style.width,
        height: style.height,
        display: style.display,
        visibility: style.visibility,
      };
    });
    console.log('Map container style:', JSON.stringify(mapContainer, null, 2));

    // Check parent container
    const parentContainer = await page.evaluate(() => {
      const map = document.querySelector('.service-zone-map');
      if (!map) return 'Map container not found';
      const style = window.getComputedStyle(map);
      return {
        width: style.width,
        height: style.height,
        display: style.display,
      };
    });
    console.log('Parent container style:', JSON.stringify(parentContainer, null, 2));

  } catch (error) {
    console.error('Error during test:', error.message);
  }

  await browser.close();
  console.log('\n=== Test Completed ===');
})();