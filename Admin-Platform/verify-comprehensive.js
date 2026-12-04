const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log('=== Testing Role-Specific Sign-In Experience ===\n');
  
  // Test 1: Customer Login
  console.log('--- Customer Login (role=customer) ---');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/login?role=customer', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  let heading = await page.locator('h1').textContent();
  console.log('Heading:', heading);
  
  let link = await page.locator('.auth-switch a').getAttribute('href');
  console.log('Signup link:', link);
  
  let text = await page.locator('.auth-switch a').textContent();
  console.log('Signup link text:', text);
  
  // Test 2: Merchant Login
  console.log('\n--- Merchant Login (role=merchant) ---');
  await page.goto('http://localhost:3000/login?role=merchant', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  heading = await page.locator('h1').textContent();
  console.log('Heading:', heading);
  
  link = await page.locator('.auth-switch a').getAttribute('href');
  console.log('Signup link:', link);
  
  text = await page.locator('.auth-switch a').textContent();
  console.log('Signup link text:', text);
  
  let links = await page.locator('.role-links a').evaluateAll(els => els.map(el => ({ 
    href: el.getAttribute('href'), 
    text: el.textContent 
  })));
  console.log('Other account links:', JSON.stringify(links, null, 2));
  
  // Test 3: Admin Login
  console.log('\n--- Admin Login (role=admin) ---');
  await page.goto('http://localhost:3000/login?role=admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  heading = await page.locator('h1').textContent();
  console.log('Heading:', heading);
  
  link = await page.locator('.auth-switch a').getAttribute('href');
  console.log('Signup link:', link);
  
  text = await page.locator('.auth-switch a').textContent();
  console.log('Signup link text:', text);
  
  links = await page.locator('.role-links a').evaluateAll(els => els.map(el => ({ 
    href: el.getAttribute('href'), 
    text: el.textContent 
  })));
  console.log('Other account links:', JSON.stringify(links, null, 2));
  
  // Test 4: Delivery Partner Login
  console.log('\n--- Delivery Partner Login (role=delivery) ---');
  await page.goto('http://localhost:3000/login?role=delivery', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  heading = await page.locator('h1').textContent();
  console.log('Heading:', heading);
  
  link = await page.locator('.auth-switch a').getAttribute('href');
  console.log('Signup link:', link);
  
  text = await page.locator('.auth-switch a').textContent();
  console.log('Signup link text:', text);
  
  links = await page.locator('.role-links a').evaluateAll(els => els.map(el => ({ 
    href: el.getAttribute('href'), 
    text: el.textContent 
  })));
  console.log('Other account links:', JSON.stringify(links, null, 2));
  
  // Test 5: Check error message for invalid credentials (customer)
  console.log('\n--- Testing Invalid Credentials Error (Customer) ---');
  await page.goto('http://localhost:3000/login?role=customer', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  await page.fill('input[placeholder="Mobile number"]', '9999999999');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1000);
  
  let errorText = await page.locator('.auth-message--error').textContent();
  console.log('Error message for invalid phone:', errorText);
  
  // Test 6: Check admin login with invalid credentials
  console.log('\n--- Testing Invalid Credentials Error (Admin) ---');
  await page.goto('http://localhost:3000/login?role=admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  await page.fill('input[name="identifier"]', 'admin@example.com');
  await page.fill('input[type="password"]', 'wrongpassword');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1000);
  
  const errorText2 = await page.locator('.auth-message--error').textContent();
  console.log('Admin error message:', errorText2);
  
  await browser.close();
  console.log('\n=== All Tests Completed ===');
})();