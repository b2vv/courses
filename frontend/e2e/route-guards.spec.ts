import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { authFixtures as fixtures, authStatePath, trackPageRequests } from './auth';
import { disposableStudentTest } from './disposable-student';

let finishRequestTracking = () => Promise.resolve();

test.beforeEach(({ page }) => {
  finishRequestTracking = trackPageRequests(page);
});

test.afterEach(async () => {
  await finishRequestTracking();
});

test.describe('catalog learning entry', () => {
  test.use({ storageState: authStatePath('student') });

  test('R36 keeps /learn on the signed-in learning overview', async ({ page }) => {
    await page.goto('/learn');

    await expect(page).toHaveURL((url) => url.pathname === '/learn');
    await expect(page.getByRole('heading', { name: 'Моє навчання' })).toBeVisible();
  });
});

test('anonymous protected roots and nested addresses preserve their return URL', async ({
  page,
}) => {
  for (const route of ['/admin', '/admin/courses', '/learn', '/learn/go/intro']) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL((url) => {
      return url.pathname === '/login' && url.searchParams.get('returnTo') === route;
    });
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1, name: 'Увійдіть до CourseForge' }),
    ).toBeVisible();
  }
});

// The form submission and return-to assertions run when setup creates these stored sessions.
test.describe('after the student returns from sign-in', () => {
  test.use({ storageState: authStatePath('student') });

  test('DP2-NF1 a lesson URL for an unknown course shows the G0 404', async ({ page }) => {
    const path = `/learn/dp2-nf1-${randomUUID()}/${randomUUID()}`;
    await page.goto(path);

    await expect(page).toHaveURL((url) => url.pathname === path);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Сторінку не знайдено' }),
    ).toBeVisible();
    await expect(page.getByText('Не вдалося перевірити сеанс')).toHaveCount(0);
  });

  test('the student reaches the learning shell and the nested admin not-found answer', async ({
    page,
  }) => {
    await page.goto('/learn');
    await expect(page).toHaveURL((url) => url.pathname === '/learn');
    await expect(page.getByRole('heading', { name: 'Моє навчання' })).toBeVisible();

    await page.goto('/learn/go/intro');
    // The splat lesson route renders the learning shell («Ваше навчання»), not the /learn index
    // list («Моє навчання») — only the /learn index became the my-learning list.
    await expect(page.getByRole('heading', { name: 'Ваше навчання' })).toBeVisible();
    await page.goto('/admin/courses');
    await expect(page.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeVisible();
  });
});

test.describe('after the admin returns from sign-in', () => {
  test.use({ storageState: authStatePath('admin') });

  test('admin identity survives SSR and hydration with one protected-boundary revalidation', async ({
    page,
  }) => {
    const rawAdminResponse = await page.request.get('/admin');
    expect(rawAdminResponse.status()).toBe(200);
    const adminHtml = await rawAdminResponse.text();
    expect(adminHtml).toContain(fixtures.admin.name);
    expect(adminHtml).toContain('Вийти');
    // The session query is dehydrated and already resolved, so the client has the
    // viewer before it renders. The serializer deduplicates by reference — the user
    // object is emitted once and the entry holds a pointer to it — so the name is
    // asserted above, on the document, rather than inside this entry.
    expect(adminHtml).toMatch(
      /dehydratedData.*?status:"success".{0,200}?queryKey:\$R\[\d+\]=\["session"\]/s,
    );

    const rawCoursesResponse = await page.request.get('/courses');
    expect(rawCoursesResponse.status()).toBe(200);
    expect(rawCoursesResponse.headers()['cache-control']).toBe('private, no-store');
    expect(rawCoursesResponse.headers()['vary']?.split(/\s*,\s*/)).toContain('Cookie');
    const coursesHtml = await rawCoursesResponse.text();
    expect(coursesHtml).toContain(fixtures.admin.name);
    expect(coursesHtml).toContain('Вийти');

    await page.addInitScript((name) => {
      Reflect.set(window, '__courseforgeAnonymousIdentityFrameSeen', false);
      const observer = new MutationObserver(() => {
        // The identity lives in the page header (client: its actions group beside the
        // primary nav; admin: the top bar), not inside <nav>, so probe the header.
        const banner = document.querySelector('header');
        if (
          banner &&
          (!banner.textContent?.includes(name) || banner.textContent.includes('Увійти'))
        )
          Reflect.set(window, '__courseforgeAnonymousIdentityFrameSeen', true);
      });
      observer.observe(document, { childList: true, subtree: true, characterData: true });
    }, fixtures.admin.name);

    let currentUserRequests = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/auth/me') currentUserRequests += 1;
    });
    await page.goto('/admin', { waitUntil: 'networkidle' });
    await expect(page.getByText(fixtures.admin.name)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Курси' })).toBeVisible();
    expect(currentUserRequests).toBe(1);

    currentUserRequests = 0;
    await page.goto('/courses', { waitUntil: 'networkidle' });
    await expect(page.getByText(fixtures.admin.name)).toBeVisible();
    expect(currentUserRequests).toBe(0);
    expect(
      await page.evaluate(() => Reflect.get(window, '__courseforgeAnonymousIdentityFrameSeen')),
    ).toBe(false);

    await page.goto('/login?returnTo=%2Fadmin');
    await expect(page.getByRole('heading', { name: 'Ви вже увійшли' })).toBeVisible();
    await page.getByRole('button', { name: 'Продовжити' }).click();
    await expect(page).toHaveURL((url) => url.pathname === '/admin');
    await expect(page.getByRole('heading', { name: 'Курси' })).toBeVisible();

    await page.goto('/learn');
    await expect(page).toHaveURL((url) => url.pathname === '/learn');
    await expect(page.getByRole('heading', { name: 'Моє навчання' })).toBeVisible();
  });
});

disposableStudentTest(
  'public SPA transitions do not revalidate; learning does, and Back stays signed out',
  async ({ page, disposableStudent }) => {
    let currentUserRequests = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/auth/me') currentUserRequests += 1;
    });

    await page.goto('/courses', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'CourseForge — головна' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Навички, які');
    // The storefront footer also links to the catalog; the header's primary
    // navigation is the one under test.
    await page
      .getByRole('navigation', { name: 'Основна навігація' })
      .getByRole('link', { name: 'Каталог', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: 'Каталог курсів' })).toBeVisible();
    expect(currentUserRequests).toBe(0);
    await expect(page.getByText(disposableStudent)).toBeVisible();

    await page.evaluate(async () => {
      const router: unknown = Reflect.get(window, '__TSR_ROUTER__');
      if (typeof router !== 'object' || router === null)
        throw new Error('TanStack Router is unavailable');
      const navigate: unknown = Reflect.get(router, 'navigate');
      if (typeof navigate !== 'function') throw new Error('TanStack Router cannot navigate');
      await Reflect.apply(navigate, router, [{ to: '/learn' }]);
    });
    await expect(page).toHaveURL((url) => url.pathname === '/learn');
    await expect(page.getByRole('heading', { name: 'Моє навчання' })).toBeVisible();
    expect(currentUserRequests).toBe(1);

    await page.getByRole('button', { name: 'Вийти' }).click();
    await expect(page).toHaveURL((url) => url.pathname === '/courses');
    await page.goBack();
    // Back now lands on the real /learn page (the redirect was removed), and signed-out it bounces
    // through requireIdentity to /login — the point of the test holds: Back stays signed out, no
    // signed-in learning view is restored.
    await expect(page).toHaveURL((url) => url.pathname === '/login');
    await expect(page.getByText(disposableStudent)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Моє навчання' })).toHaveCount(0);
  },
);

test.describe('with stored non-admin sessions', () => {
  test.describe('as an instructor', () => {
    test.use({ storageState: authStatePath('instructor') });

    test('the admin users route renders not-found before loading the directory', async ({
      page,
    }) => {
      let directoryRequests = 0;
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/api/v1/admin/users') directoryRequests += 1;
      });

      await page.goto('/admin/users');

      await expect(page.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeVisible();
      expect(directoryRequests).toBe(0);
    });

    for (const route of ['/admin/learners', '/admin/participant-reports', '/admin/refunds']) {
      test(`QA5 refuses an instructor at ${route} without requesting its data`, async ({
        page,
      }) => {
        let protectedRequests = 0;
        page.on('request', (request) => {
          if (new URL(request.url()).pathname === `/api/v1${route}`) protectedRequests += 1;
        });

        await page.goto(route);
        await expect(page.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeVisible();
        expect(protectedRequests).toBe(0);
      });
    }

    for (const width of [390, 1280]) {
      test(`QA3/QA5 instructor navigation works at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto('/admin');
        await expect(page.getByRole('heading', { name: 'Курси' })).toBeVisible();
        if (width === 390) await page.getByRole('button', { name: 'Основна навігація' }).click();
        const adminNav = page.getByRole('navigation', { name: 'Адмінка' });
        await expect(adminNav.getByRole('link', { name: 'Курси', exact: true })).toBeVisible();
        for (const name of ['Учні', 'Скарги учасників', 'Повернення']) {
          await expect(adminNav.getByRole('link', { name, exact: true })).toHaveCount(0);
        }

        await page.goto('/teach');
        const title = 'Go: фундамент надійного бекенду';
        const coursePath = '/teach/courses/10000000-0000-4000-8000-000000000001';
        await expect(page.getByRole('heading', { name: 'Ваші курси' })).toBeVisible();
        const course = page.getByRole('main').getByRole('link', { name: title });
        await expect(course).toHaveAttribute('href', coursePath);
        await course.click();
        await expect(page).toHaveURL((url) => url.pathname === coursePath);
        const workspace = page.locator('.teach-workspace');
        await expect(workspace.getByRole('heading', { level: 1, name: title })).toBeVisible();
        await expect(
          workspace.getByRole('link', { name: 'Мої курси', exact: true }),
        ).toHaveAttribute('href', '/teach');
        const reports = workspace.getByRole('tab', { name: /^Скарги/ });
        const participants = workspace.getByRole('tab', { name: /^Учасники/ });
        await reports.click();
        await expect(page.getByRole('heading', { name: 'Черга модерації' })).toBeVisible();
        if (width === 1280) {
          await participants.click();
          const participantsURL = new URL(`${coursePath}?tab=participants`, page.url()).href;
          await expect(page).toHaveURL(participantsURL);
          await expect(participants).toHaveAttribute('aria-selected', 'true');
          await page.reload();
          await expect(page).toHaveURL(participantsURL);
          await expect(participants).toHaveAttribute('aria-selected', 'true');
          await expect(workspace.getByRole('region', { name: 'Учасники' })).toBeVisible();
          await page.goBack();
          await expect(page).toHaveURL((url) => url.pathname === '/teach');
          await expect(page.getByRole('heading', { name: 'Ваші курси' })).toBeVisible();
          await page.goForward();
          await expect(page).toHaveURL(participantsURL);
          await expect(participants).toHaveAttribute('aria-selected', 'true');
          await expect(workspace.getByRole('region', { name: 'Учасники' })).toBeVisible();
        }
        if (width === 390) await page.getByRole('button', { name: 'Основна навігація' }).click();
        const teachNav = page.getByRole('navigation', { name: 'Кабінет викладача' });
        await expect(teachNav.getByRole('link', { name: 'Учні' })).toHaveAttribute(
          'href',
          '/teach/learners',
        );
        const myCourses = teachNav.getByRole('link', { name: 'Мої курси', exact: true });
        await expect(myCourses).toHaveAttribute('aria-current', 'page');
        await myCourses.click();
        await expect(page.getByRole('heading', { name: 'Ваші курси' })).toBeVisible();
      });
    }
  });

  test.describe('as a student', () => {
    test.use({ storageState: authStatePath('student') });

    test('R20 direct API access is refused without mutating the user', async ({
      page,
      browser,
      baseURL,
    }) => {
      if (baseURL === undefined) throw new Error('Playwright baseURL is required');
      const targetID = '40000000-0000-4000-8000-0000000000d3';

      await page.goto('/courses');
      await expect(page.getByText(fixtures.student.name, { exact: true })).toBeVisible();

      const readResponse = await page.request.get('/api/v1/admin/users');
      expect(readResponse.status()).toBe(403);
      expect(await readResponse.json()).toMatchObject({ error: { code: 'forbidden' } });

      const mutationResponse = await page.request.post(`/api/v1/admin/users/${targetID}/status`, {
        data: { status: 'blocked' },
        headers: { Origin: new URL(baseURL).origin },
      });
      expect(mutationResponse.status()).toBe(403);
      expect(await mutationResponse.json()).toMatchObject({ error: { code: 'forbidden' } });

      const adminContext = await browser.newContext({
        baseURL,
        storageState: authStatePath('admin'),
      });
      try {
        const unchangedResponse = await adminContext.request.get(
          '/api/v1/admin/users?q=reset-me%40courseforge.local',
        );
        expect(unchangedResponse.status()).toBe(200);
        expect(await unchangedResponse.json()).toMatchObject({
          items: [{ id: targetID, status: 'active' }],
        });
      } finally {
        await adminContext.close();
      }
    });
  });
});
