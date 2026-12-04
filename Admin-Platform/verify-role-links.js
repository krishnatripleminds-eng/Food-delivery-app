const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Test "Other account access" links for each role on login page
  const roles = [
    { role: 'customer', name: 'customer' },
    { role: 'merchant', name: 'merchant' },
    { role: 'admin', name: 'admin' },
    { role: 'delivery', name: 'delivery' },
  ];
  
  for (const r of roles) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://localhost:3000/login?role=${r.role}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    
    // Find the "Other account access" links
    const links = await page.locator('.role-links a').evaluateAll(els => els.map(el => ({ 
      href: el.getAttribute('href'), 
      text: el.textContent 
    })));
    console.log(`Role ${r.role} other account links:`, JSON.stringify(links, null, 2));
  }
  
  // Also test on signup page
  console.log("\n--- Signup page Other account access ---");
  const signupRoles = [
    { role: 'customer', name: 'customer' },
    { role: 'merchant', name: 'merchant' },
    { role: 'delivery', name: 'delivery' },
  ];
  
  for (const r of signupRoles) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://localhost:3000/signup?role=${r.role}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    
    const links = await page.locator('.role-links a').evaluateAll(els => els.map(el => ({ 
      href: el.getAttribute('href'), 
      text: el.textContent 
    })));
    console.log(`Signup Role ${r.role} other account links:`, JSON.stringify(links, null, 2));
  }
  
  await browser.close();
})();