const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:3000/login?role=customer', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  // Check form structure
  const inputs = await page.locator('input').evaluateAll(els => els.map(el => ({ 
    name: el.getAttribute('name'), 
    type: el.getAttribute('type'),
    placeholder: el.getAttribute('placeholder')
  })));
  console.log('Input fields:', JSON.stringify(inputs, null, 2));
  
  // Test empty form submission
  const submitBtn = page.locator('button[type="submit"]');
  await submitBtn.click();
  await page.waitForTimeout(500);
  
  const errorCount = await page.locator('.auth-field--error').count();
  console.log('Error fields after empty submit:', errorCount);
  
  // Check error message
  const errorText = await page.locator('.auth-message--error').textContent();
  console.log('Error message:', errorText);
  
  // Test admin login
  await page.goto('http://localhost:3000/login?role=admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  
  const adminInputs = await page.locator('input').evaluateAll(els => els.map(el => ({ 
    name: el.getAttribute('name'), 
    type: el.getAttribute('type'),
    placeholder: el.getAttribute('placeholder')
  })));
  console.log('Admin input fields:', JSON.stringify(adminInputs, null, 2));
  
  // Test empty submit for admin
  await page.click('button[type="submit"]');
  await page.waitForTimeout(500);
  
  const adminErrorCount = await page.locator('.auth-field--error').count();
  console.log('Admin error fields:', adminErrorCount);
  
  const adminErrorText = await page.locator('.auth-message--error').textContent();
  console.log('Admin error message:', adminErrorText);
  
  await browser.close();
})();