const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Test login page signup links for each role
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
    
    // Find the signup link
    const signupLink = await page.locator('.auth-switch a').getAttribute('href');
    console.log(`Role ${r.role} signup link: ${signupLink}`);
    
    // Check the link text
    const linkText = await page.locator('.auth-switch a').textContent();
    console.log(`Role ${r.role} signup link text: ${linkText}`);
  }
  
  // Also test signup page "Sign in" links
  console.log("\n--- Signup page Sign in links ---");
  const signupRoles = [
    { role: 'customer', name: 'customer' },
    { role: 'merchant', name: 'merchant' },
    { role: 'delivery', name: 'delivery' },
  ];
  
  for (const r of signupRoles) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://localhost:3000/signup?role=${r.role}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    
    const signinLink = await page.locator('.auth-switch a').getAttribute('href');
    console.log(`Signup Role ${r.role} sign in link: ${signinLink}`);
    
    const linkText = await page.locator('.auth-switch a').textContent();
    console.log(`Signup Role ${r.role} sign in link text: ${linkText}`);
  }
  
  await browser.close();
})();