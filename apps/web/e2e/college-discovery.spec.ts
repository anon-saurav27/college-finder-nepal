import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, chromium } from '@playwright/test';
test('compares two colleges on a phone and serves the public offline page', async ({page,context}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/colleges');
  const compare = page.getByRole('button',{name:'Compare',exact:true});
  await compare.first().click();
  await compare.first().click();
  await page.getByRole('link',{name:/Compare 2 colleges/}).first().click();
  await expect(page.getByRole('rowheader',{name:'Admission requirements'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('rowheader',{name:'Facilities'})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy();
  const manifest = await page.request.get('/manifest.webmanifest');
  expect((await manifest.json()).short_name).toBe('EduPool');
  await context.setOffline(true);
  await page.goto('/dashboard/student');
  await expect(page.getByRole('heading',{name:'You’re offline'})).toBeVisible();
  const cachedPaths = await page.evaluate(async () => {
    const names = (await caches.keys()).filter(name => name.startsWith('edupool-offline-'));
    const entries = await Promise.all(names.map(async name => (await caches.open(name)).keys()));
    return entries.flat().map(request => new URL(request.url).pathname);
  });
  expect(cachedPaths).toEqual(['/offline.html']);
});
test('saves a campus, records interest and restores the student session after reload', async ({page}) => {
  await page.goto('/login/student');
  await page.getByLabel('Email Address').fill('aarav.sharma@student.edu.np');
  await page.locator('input[name=password]').fill('StudentNepal#2026');
  await page.getByRole('button',{name:/Sign In as USER/i}).click();
  await expect(page).toHaveURL(/dashboard\/student/);
  await page.goto('/colleges?limit=12');
  await page.getByRole('link',{name:'View details',exact:true}).first().click();
  await expect(page).toHaveURL(/\/colleges\/[^?]+$/,{timeout:15000});
  await expect(page.getByRole('button',{name:/Track admission interest|Interest recorded/})).toBeVisible();
  const name = await page.getByRole('heading', { level: 1 }).innerText();
  const save=page.getByRole('button',{name:/^(Save|Saved)$/});
  if(await save.getAttribute('aria-pressed') !== 'true') await save.click();
  await expect(save).toHaveAttribute('aria-pressed','true');
  const interest=page.getByRole('button',{name:/Track admission interest|Interest recorded/});
  if(await interest.getAttribute('aria-pressed') !== 'true') await interest.click();
  await expect(interest).toHaveAttribute('aria-pressed','true');
  await page.goto('/dashboard/student');
  for (const group of ['Saved colleges','Recently viewed','Admission interests']) {
    await expect(page.getByRole('heading',{name:group,exact:true}).locator('..').getByRole('link',{name,exact:true})).toBeVisible();
  }
  expect(await page.evaluate(() => localStorage.getItem('cn_session'))).toBeNull();
});

test('meets Chrome installability checks in a regular profile', async ({baseURL}) => {
  const dir = await mkdtemp(join(tmpdir(), 'edupool-pwa-'));
  const ctx = await chromium.launchPersistentContext(dir, {channel:process.env.E2E_BROWSER_CHANNEL,baseURL});
  try {
    const page = await ctx.newPage();
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cdp = await ctx.newCDPSession(page);
    await expect.poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
  } finally {
    await ctx.close();
    await rm(dir,{recursive:true,force:true});
  }
});
