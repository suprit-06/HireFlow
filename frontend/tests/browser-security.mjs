// Local regression checks only. Uses no personal data or sign-in credentials.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const site = 'http://localhost:3000';
const browser = await chromium.launch({channel:'chrome', headless:true});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  await page.addInitScript(() => {
    window.policyErrors = [];
    document.addEventListener('securitypolicyviolation', event => {
      window.policyErrors.push(event.effectiveDirective);
    });
  });
  const nonces = new Set();
  for (const route of ['/','/sign-in','/sign-up','/profile','/interview','/analyze']) {
    const response = await page.goto(site+route, {timeout:60000});
    assert.equal(response.status(),200);
    const headers = response.headers();
    const policy = headers['content-security-policy'] || '';
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    assert(nonce && !nonces.has(nonce), 'Expected a fresh nonce for '+route);
    nonces.add(nonce);
    assert(policy.includes("'strict-dynamic'") && policy.includes("frame-ancestors 'none'"));
    assert.equal(headers['x-frame-options'],'DENY');
    assert.equal(headers['x-content-type-options'],'nosniff');
    assert.equal(headers['x-powered-by'],undefined);
    assert(headers['permissions-policy'].includes('microphone=(self)'));
    await page.waitForFunction(() => window.Clerk?.loaded === true);
    if (['/profile','/analyze','/interview'].includes(route)) assert(new URL(page.url()).pathname.startsWith('/sign-in'));
    await page.locator('main').first().waitFor();
    assert.deepEqual(await page.evaluate(() => window.policyErrors),[]);
    console.log(route, 'passed');
  }
  for (const method of ['POST','PATCH']) {
    const response = await page.request.fetch(site+'/api/profile/setup', {
      method, headers: {Origin: site}, data: {}
    });
    assert.equal(response.status(),401);
    assert.match(response.headers()['cache-control'],/no-store/);
  }
  console.log('Unsigned profile modifications rejected.');
} finally {
  await browser.close();
}
