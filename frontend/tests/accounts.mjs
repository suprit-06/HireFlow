// Opt-in integration check. Run against a local app with Clerk development keys.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from '@playwright/test';
import { clerkSetup, setupClerkTestingToken } from '@clerk/testing/playwright';
import { createClerkClient } from '@clerk/backend';

process.loadEnvFile('.env.local');
const secretKey = process.env.CLERK_SECRET_KEY;
assert(secretKey?.startsWith('sk_test_') && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_test_'),
  'This test requires a Clerk development instance.');
const client = createClerkClient({secretKey});
const email = 'hireflow-' + randomUUID() + '+clerk_test@example.com';
const password = randomUUID() + 'aA9!';
const site = 'http://localhost:3000';
await clerkSetup();
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  const page = await browser.newPage({viewport:{width:1366,height:900}});
  page.setDefaultTimeout(20000);
  const fixture = await browser.newPage();
  await fixture.setContent('<h1>Avery Lane</h1><p>Role: Product designer</p><p>Location: Bengaluru, India</p><p>Skills: Figma, Research, Prototyping, Design systems</p><p>Summary: I design tools that make everyday work easier.</p>');
  const resume = await fixture.pdf();
  await fixture.close();
  await setupClerkTestingToken({page});
  await page.goto(site + '/profile');
  await page.waitForURL('**/sign-in**');
  await page.locator('input[name=identifier]').waitFor();
  await page.setViewportSize({width:320,height:800});
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.goto(site + '/register');
  await page.locator('input[name=emailAddress]').fill(email);
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.setViewportSize({width:1366,height:900});
  await page.locator('input[name=password]').fill(password);
  await page.locator('button.cl-formButtonPrimary:visible').first().click();
  await page.locator('input[autocomplete=one-time-code]').first().fill('424242');
  await page.waitForURL('**/profile/complete', {timeout:45000}).catch(async error => {
    console.error('Setup redirect stopped at', new URL(page.url()).pathname);
    throw error;
  });
  const upload = page.getByLabel('Resume file');
  await page.getByText('Choose a resume').waitFor();
  assert.equal(await page.getByRole('button',{name:'Save profile'}).count(), 0);
  const setupStatus = () => page.evaluate(async () => {
    const res = await fetch('/api/profile/setup', {
      method:'PATCH', headers:{'X-Profile-User':window.Clerk.user.id,'Content-Type':'application/json'},
      body:JSON.stringify({name:'Avery Lane',role:'',location:'',skills:'',bio:''}),
    });
    return res.status;
  });
  assert.equal(await setupStatus(),409);
  await page.reload();
  await page.getByText('Choose a resume').waitFor();
  await page.setViewportSize({width:375,height:812});
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.locator('#site-navigation').waitFor({state:'hidden'});
  if (process.env.HIREFLOW_SCREENSHOTS) await page.screenshot({path:'../SCREENSHOTS/setup-mobile.png',animations:'disabled'});
  await upload.setInputFiles({name:'empty.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)});
  await page.getByText(/non-empty PDF/).waitFor();
  await page.setViewportSize({width:1366,height:900});
  await upload.setInputFiles({name:'resume.pdf',mimeType:'application/pdf',buffer:resume});
  await page.getByRole('heading',{name:'Review your details'}).waitFor({timeout:110000});
  assert.equal(await page.getByLabel('Display name').inputValue(),'Avery Lane');
  assert.match(await page.getByLabel('Target role').inputValue(),/product designer/i);
  assert.match(await page.getByLabel('Skills and tools').inputValue(),/Figma/);
  assert.match(await page.getByLabel('Location').inputValue(),/Bengaluru/);
  if (process.env.HIREFLOW_SCREENSHOTS) await page.locator('main').screenshot({path:'../SCREENSHOTS/setup-review.png',animations:'disabled'});
  await page.getByLabel('Display name').fill('Avery Lane Jones');
  await page.getByLabel('Target role').fill('UX designer');
  await page.getByRole('button',{name:'Save profile'}).click();
  await page.waitForURL(site+'/profile');
  await page.getByRole('heading',{name:'Avery Lane Jones'}).waitFor();
  await page.getByText('UX designer',{exact:true}).waitFor();
  assert.equal(await setupStatus(),409);
  await page.goto(site+'/profile/complete');
  await page.waitForURL(site+'/profile');
  console.log('Registration, resume import, correction and completed profile redirect passed.');
  await page.getByRole('button',{name:'Edit profile'}).click();
  await page.getByLabel('Display name').fill('Avery Lane');
  await page.getByLabel('Target role').fill('Product designer');
  await page.getByLabel('Location').fill('Bengaluru, India');
  await page.getByRole('textbox',{name:/Skills and tools/}).fill('Figma, Research, Prototyping, Design systems');
  await page.getByLabel('About you').fill('I design tools that make everyday work easier.');
  await page.getByRole('button',{name:'Save changes'}).click();
  await page.getByText('Profile saved.').waitFor();
  await page.reload();
  await page.getByRole('heading',{name:'Avery Lane'}).waitFor();
  await page.getByText('Account & security').click();
  await page.getByText('Security',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:375,height:812});
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.waitForURL(site+'/');
  await page.goto(site+'/profile');
  await page.waitForURL('**/sign-in**');
  await page.locator('input[name=identifier]').fill(email);
  await page.locator('button.cl-formButtonPrimary:visible').first().click();
  await page.locator('input[name=password]:visible').fill(password);
  await page.locator('button.cl-formButtonPrimary:visible').first().click();
  const verification = page.locator('input[autocomplete=one-time-code]').first();
  await verification.or(page.locator('.profile-card')).first().waitFor();
  if (await verification.isVisible()) await verification.fill('424242');
  await page.getByRole('heading',{name:'Avery Lane'}).waitFor();
  assert.equal(new URL(page.url()).pathname,'/profile');
  console.log('Saved profile, security, mobile layout, sign-out and returning sign-in passed.');
  await page.goto(site+'/analyze');
  await page.locator('input[type=file]').first().waitFor({state:'attached'});
  await page.goto(site+'/interview');
  await page.getByLabel('Your name').fill('Avery');
  await page.getByLabel('Job description').fill('Design accessible user interfaces for a small product team.');
  await page.getByRole('button',{name:'Start interview'}).click();
  await page.getByText(/Hi Avery/).first().waitFor();
  assert.deepEqual(await page.evaluate(() => {
    const key = 'hireflow-interview:' + window.Clerk.user.id;
    return Object.keys(JSON.parse(sessionStorage.getItem(key)));
  }), ['id']);
  await page.reload();
  await page.getByText(/Hi Avery/).first().waitFor();
  console.log('Signed-in analyzer, interview start and restore passed.');
} finally {
  await browser.close();
  // Delete only the unique test account created during this run.
  const {data} = await client.users.getUserList({emailAddress:[email]});
  for (const user of data) {
    if (user.primaryEmailAddress?.emailAddress === email) await client.users.deleteUser(user.id);
  }
}
