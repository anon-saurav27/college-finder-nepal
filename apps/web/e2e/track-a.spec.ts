import { expect, test } from '@playwright/test';

for (const structureType of ['YEARLY', 'SEMESTER'] as const) {
  test(`new ${structureType.toLowerCase()} terms can immediately receive subjects`, async ({ page }) => {
    const login = await page.request.post('/api/v1/auth/login/university', {
      data: { email: 'pu@edupool.com', password: 'pu@123' },
    });
    expect(login.ok()).toBeTruthy();
    const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
    const created = await page.request.post('/api/v1/programs', {
      headers, data: { name: 'Syllabus workflow ' + Date.now(), code: 'SYL-QA', levelName: 'Bachelor', structureType, durationUnits: 2 },
    });
    expect(created.status()).toBe(201);
    const programId = (await created.json()).id;
    try {
      await page.goto('/dashboard/university');
      const openEditor = async () => {
        await page.getByRole('button', { name: 'Syllabus Editor & Bulk CSV' }).click();
        await page.getByLabel('Select program to manage syllabus').selectOption(programId);
      };
      await openEditor();
      const term = page.getByLabel('Term for new subject');
      await expect(term.locator('option:checked')).toHaveText('Add a term first');
      const termForm = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add Term', exact: true }) });
      await termForm.getByRole('button').click();
      await expect(term.locator('option:checked')).toHaveText(structureType === 'YEARLY' ? 'Year 1' : 'Semester 1');
      await termForm.getByRole('spinbutton').fill('2');
      await termForm.getByPlaceholder('Title (optional)').fill('Applied studies');
      await termForm.getByRole('button').click();
      await expect(term.locator('option:checked')).toHaveText('Applied studies');
      await page.getByPlaceholder('Code (e.g. CSC109)').fill('LAB201');
      await page.getByPlaceholder('Subject Name').fill('Field Practice');
      await page.getByRole('button', { name: 'Add Subject', exact: true }).click();
      await expect(page.getByText('Field Practice', { exact: true })).toBeVisible();
      await page.reload();
      await openEditor();
      await term.selectOption({ label: 'Applied studies' });
      await expect(page.getByText('Field Practice', { exact: true })).toBeVisible();
      const stored = await (await page.request.get('/api/v1/programs/' + programId)).json();
      expect(stored.syllabus[0].subjects).toHaveLength(0);
      expect(stored.syllabus[1].subjects).toMatchObject([{ code: 'LAB201', name: 'Field Practice' }]);
    } finally {
      await page.request.delete('/api/v1/programs/' + programId, { headers });
    }
  });
}

test('validates password composition before submitting registration', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Full Name / Contact Person').fill('Demo Applicant');
  await page.getByLabel('Email Address').fill('applicant@example.test');
  await page.getByLabel('Strong Password').fill('alllowercase');
  let submissions = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/auth/register')) submissions++;
  });
  await page.getByRole('button', { name: 'Register Account' }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('uppercase');
  expect(submissions).toBe(0);
});

test('checks dashboard permissions on a direct navigation and after logout', async ({ page, request }) => {
  expect((await request.get('/dashboard/admin', { maxRedirects: 0 })).status()).toBe(307);
  const login = await page.request.post('/api/v1/auth/login/user', {
    data: { email: 'aarav.sharma@student.edu.np', password: 'StudentNepal#2026' },
  });
  expect(login.ok()).toBeTruthy();
  expect((await page.request.get('/dashboard/student', { maxRedirects: 0 })).status()).toBe(200);
  const restricted = await page.request.get('/dashboard/admin', { maxRedirects: 0 });
  expect(restricted.headers().location).toContain('/login/admin');
  await page.request.post('/api/v1/auth/logout', {
    headers: { Authorization: 'Bearer ' + (await login.json()).accessToken },
  });
  expect((await page.request.get('/dashboard/student', { maxRedirects: 0 })).status()).toBe(307);
});

test('admin maintains the university, college, and program catalog through their full lifecycles', async ({ request }) => {
  const login = await request.post('/api/v1/auth/login/admin', {
    data: { email: 'admin@collegenepal.edu.np', password: 'AdminNepal#2026' },
  });
  const headers = { Authorization: 'Bearer ' + (await login.json()).accessToken };
  const suffix = Date.now();
  const catalog = '/api/v1/';
  const university = await request.post(catalog + 'universities', {
    headers, data: { name: 'Demonstration University ' + suffix },
  });
  expect(university.status()).toBe(201);
  const universityId = (await university.json()).id;
  const entities = [
    { path: 'programs', deletion: 'programs', data: { name: 'Demonstration Program ' + suffix,
      universityId, code: 'DEMO', levelName: 'Bachelor', structureType: 'YEARLY', durationUnits: 4 } },
    { path: 'colleges', deletion: 'admin/colleges', data: { name: 'Demonstration College ' + suffix, universityId } },
  ];
  const records = [];
  for (const entry of entities) {
    const created = await request.post(catalog + entry.path, { headers, data: entry.data });
    expect(created.status()).toBe(201);
    records.push({ ...entry, id: (await created.json()).id });
  }
  records.push({ path: 'universities', deletion: 'admin/universities', id: universityId });
  for (const record of records) {
    const detail = catalog + record.path + '/' + record.id;
    expect((await request.get(detail)).ok()).toBeTruthy();
    const name = 'Updated ' + record.path + ' ' + suffix;
    expect((await request.patch(detail, { headers, data: { name } })).ok()).toBeTruthy();
    expect((await (await request.get(detail)).json()).name).toBe(name);
    expect((await request.delete(catalog + record.deletion + '/' + record.id, { headers })).ok()).toBeTruthy();
    expect((await request.get(detail)).status()).toBe(404);
  }
});
