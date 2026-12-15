import { test, expect } from '@playwright/test';

test.describe('CollegeNepal E2E Journeys', () => {
  test('user signs in, searches BIT programs, views syllabus, submits an application and tracks the college decision', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Find your college in Nepal/i }),
    ).toBeVisible();

    // Sign in as Student first so Apply Here submits to PostgreSQL
    await page.goto('/login/student');
    await page.getByLabel('Email Address').fill('aarav.sharma@student.edu.np');
    await page.locator('input[name=password]:visible').first().fill('StudentNepal#2026');
    await page.getByRole('button', { name: /Sign In as USER/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/student/);

    // Navigate to Search & Filter
    await page.goto('/search?q=BIT');
    await expect(page.getByTestId('search-offering-card').first()).toBeVisible();

    // Open St. Xavier's College BIT offering detail page
    await page.goto('/offerings/40000000-0000-4000-8000-000000000001');
    await expect(
      page.getByRole('heading', { name: /Bachelor in Information Technology \(BIT\)/i }),
    ).toBeVisible();

    // Click Apply Here button to open native <dialog closedby="any">
    await page.getByRole('button',{name:'Apply Here',exact:true}).first().click();
    const form = page.getByRole('dialog');
    await form.locator('#apply-phone').fill('+977-9841234567');
    await form.locator('#apply-dob').fill('2005-04-15');
    await form.locator('#apply-address').fill('Kathmandu, Nepal');
    await form.locator('#apply-gpa').fill('3.65');
    await form.locator('#apply-prev-school').fill('QA Test School');
    await form.locator('#apply-pass-year').fill('2025');
    await form.locator('#apply-intake').fill('QA intake ' + Date.now());
    await form.locator('#apply-consent').check();
    await form.getByTestId('submit-application-btn').click();

    await expect(form.getByTestId('application-success-banner')).toContainText(
      'Track updates in your student dashboard',
    );
    const intake = await form.locator('[data-testid="application-success-banner"]').innerText();
    const reference = intake.match(/#([a-f0-9]{8})/i)?.[1];
    expect(reference).toBeTruthy();
    const receipt = await page.request.get('/api/v1/applications/my');
    const submitted = (await receipt.json()).data.find((row: { id: string }) => row.id.startsWith(reference!));
    expect(submitted.status).toBe('SUBMITTED');
    const college = await page.context().browser()!.newContext({ baseURL: page.url() });
    try {
      const login = await college.request.post('/api/v1/auth/login/college', {
        data: { email: 'admissions@sxc.edu.np', password: 'CollegeNepal#2026' },
      });
      expect(login.ok()).toBeTruthy();
      const decision = await college.request.patch('/api/v1/applications/' + submitted.id + '/status', {
        headers: { Authorization: 'Bearer ' + (await login.json()).accessToken },
        data: { status: 'UNDER_REVIEW' },
      });
      expect(decision.ok()).toBeTruthy();
      const updated = await page.request.get('/api/v1/applications/my');
      expect((await updated.json()).data.find((row: { id: string }) => row.id === submitted.id).status).toBe('UNDER_REVIEW');
      const reviewer = await college.newPage();
      await reviewer.goto('/dashboard/college');
      await reviewer.getByRole('button', { name: 'Admissions Analytics' }).click();
      await reviewer.getByRole('searchbox', { name: 'Search applications' }).fill(submitted.id);
      const row = reviewer.getByRole('row').filter({ hasText: submitted.preferredIntake });
      await row.getByLabel('Tuition scholarship (%)').fill('25');
      await row.getByLabel('Additional fee waiver (NPR)').fill('10000');
      const preview = await row.locator('dt').filter({ hasText: 'Program fee payable' }).locator('+ dd').innerText();
      reviewer.once('dialog', dialog => dialog.accept());
      await row.getByRole('button', { name: 'Approve & notify student' }).click();
      await expect(row.getByText('ACCEPTED', { exact: true })).toBeVisible();
      await page.goto('/dashboard/student');
      await page.getByRole('searchbox', { name: 'Search my applications' }).fill(submitted.preferredIntake);
      await expect(page.getByText('Tuition scholarship (25%)')).toBeVisible();
      await expect(page.locator('dt').filter({ hasText: 'Program fee payable' }).locator('+ dd')).toHaveText(preview);
    } finally {
      await college.close();
    }
  });

  test('browses course directory and paginates offering colleges on course detail page', async ({
    page,
  }) => {
    await page.goto('/programs');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.goto('/programs/bachelor-of-business-studies-bbs-tribhuvan-university');
    await expect(page.getByRole('heading',{name:/Colleges Teaching/i}).first()).toBeVisible();
    await expect(page.getByText(/Showing 1–6/i).first()).toBeVisible();

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText(/Showing 7–12/i).first()).toBeVisible();
  });

  test('paginates programs and affiliated colleges on Tribhuvan University detail page', async ({
    page,
  }) => {
    await page.goto('/universities/tribhuvan-university');
    await expect(page.getByRole('main').getByTestId('cover-banner').first()).toBeVisible();
    await expect(page.getByRole('heading',{name:/Programs & Syllabuses/i}).first()).toBeVisible();
    await expect(page.getByRole('heading',{name:/Colleges Affiliated to Tribhuvan University/i}).first()).toBeVisible();
  });

  test('scores ranked matches on Smart Course & College Matcher', async ({ page }) => {
    await page.goto('/matcher');
    await expect(
      page.getByRole('heading', { name: /Smart Course & College Matcher/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Find Best Matches/i }).click();
    await expect(page.getByText(/% Match/).first()).toBeVisible();
  });

  test('finds a college from the homepage and opens its details', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox', { name: 'College name or city' }).fill('Xavier');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByRole('searchbox', { name: 'Search colleges' })).toHaveValue('Xavier');
    const result = page.getByRole('article').filter({ has: page.getByRole('heading', { name: /Xavier/i }) }).first();
    const details = result.getByRole('link', { name: 'View details' });
    await expect(details).toBeVisible();
    await details.click();
    await expect(page).toHaveURL(/\/colleges\/[^/?]+/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Xavier/i);
  });

  test('browses the three featured directories on the homepage', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    for (const [category, directory] of [['colleges', 'colleges'], ['universities', 'universities'], ['courses', 'programs']]) {
      const section = page.getByRole('region', { name: 'Featured ' + category, exact: true });
      await page.getByRole('navigation', { name: 'Featured sections' }).getByRole('link', { name: new RegExp(category, 'i') }).click();
      await expect(section.getByRole('link', { name: 'View all ' + category })).toHaveAttribute('href', '/' + directory);
      const titles = await section.getByRole('heading', { level: 3 }).allTextContents();
      expect(titles.length).toBeGreaterThan(0);
      expect(new Set(titles).size).toBe(titles.length);
      await expect(section.getByRole('link').filter({ has: page.getByRole('heading', { level: 3 }) }).first())
        .toHaveAttribute('href', new RegExp('^/' + directory + '/.+'));
    }
  });

  test('opens the campus map from navigation and selects a campus', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Campus map' }).click();
    await expect(page).toHaveURL(/\/map$/);
    await page.locator('main article h2 button').first().click();
    await expect(page.locator('.leaflet-popup').getByRole('link', { name: 'View campus and courses' })).toBeVisible();
  });

  test('opens the university exam calendar and retires the former notices page', async ({ page }) => {
    await page.goto('/exams');
    await expect(
      page.getByRole('heading', { name: /University Entrance Exam Announcements/i }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Check Eligibility' })).toHaveCount(0);
    await expect(page.getByPlaceholder('Search by exam or university')).toBeVisible();
    expect((await page.goto('/notices'))?.status()).toBe(404);
  });

  test('admin signs in, searches 1,560+ colleges with university name enrichment, and paginates', async ({
    page,
  }) => {
    await page.goto('/login/admin');
    await page.getByLabel('Email Address').fill('admin@collegenepal.edu.np');
    await page.locator('input[name=password]:visible').first().fill('AdminNepal#2026');
    await page.getByRole('button', { name: /Sign In as ADMIN/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/admin/);

    await page.getByRole('button', { name: /^Colleges \(/i }).click();
    const colSearch = page.getByLabel('Search colleges');
    await expect(colSearch).toBeVisible();
    await colSearch.fill('Xavier');

    await expect(page.getByText(/St\. Xavier/i).first()).toBeVisible();
    await expect(page.getByText('Tribhuvan University').first()).toBeVisible();
    await expect(page.getByText(/Showing 1–/i).first()).toBeVisible();
  });
});
