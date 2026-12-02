import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page, type Request } from '@playwright/test';
import axe from 'axe-core';
import type {
  AdminCourseSaveRequest,
  AdminCourseTree,
  AdminCourseWrite,
} from '../src/adapters/api/generated/models';
import { authFixtures, authStatePath, trackPageRequests } from './auth';
import { contractField } from './contract';
import { deleteE2ECourse } from './course-cleanup';

declare global {
  interface Window {
    axe: typeof axe;
  }
}

const runNamespace = `e2e-purchase-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
// Module state is local to this Playwright worker, including when a failed test stops it.
const cleanupCourseIDs = new Set<string>();
const adminID = '40000000-0000-4000-8000-000000000003';
type CourseToken = { id: string; updatedAt: string };

function token(payload: object): CourseToken {
  const id = contractField<AdminCourseTree>(payload, 'id');
  const updatedAt = contractField<AdminCourseTree>(payload, 'updatedAt');
  if (typeof id !== 'string' || typeof updatedAt !== 'string') {
    throw new Error('Admin response must carry id and updatedAt');
  }
  return { id, updatedAt };
}

function origin(baseURL: string) {
  return { Origin: new URL(baseURL).origin };
}

async function wcagViolations(page: Page) {
  await page.addScriptTag({ content: axe.source });
  return page.evaluate(async () => {
    const results = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] });
    return results.violations.map((item) => ({
      id: item.id,
      targets: item.nodes.map((node) => node.target.join(' ')),
    }));
  });
}

/** 200% text zoom on a phone width: nothing may push the page sideways. */
async function overflowAtDoubleText(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('body *'))
      .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
      .map((element) => `${element.tagName}.${element.className}`),
  );
}

test.use({ storageState: authStatePath('student') });

test.afterAll(async () => {
  test.setTimeout(60_000);
  const results = await Promise.allSettled([...cleanupCourseIDs].map(deleteE2ECourse));
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (failures.length > 0) throw new AggregateError(failures, 'Course cleanup failed');
});

test('Pay11 Pay13 Pay10 Pay09 a student without access sees the outline, opens the preview and starts a purchase — 44px, axe light/dark, keyboard, 200% text', async ({
  page,
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('Playwright baseURL is required');
  const slug = `${runNamespace}-paid`;
  const lockedLesson = { id: randomUUID(), title: 'Практика' };
  // The preview is the SECOND lesson: the defect fixed in slice 1 read only the first.
  const previewLesson = { id: randomUUID(), title: 'Вступ' };
  let courseId = '';
  const admin = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  try {
    const draft = {
      slug,
      title: `Платний курс ${runNamespace}`,
      summary: 'A run-scoped paid course.',
      description: 'A paid course with a preview on its second lesson.',
      instructorId: adminID,
    };
    const created = await admin.request.post('/api/v1/admin/courses', {
      data: draft,
      headers: origin(baseURL),
    });
    expect(created.status(), await created.text()).toBe(201);
    const body: unknown = await created.json();
    if (typeof body !== 'object' || body === null || !('id' in body) || typeof body.id !== 'string')
      throw new Error('Course response must carry id');
    cleanupCourseIDs.add(body.id);
    const course = token(body);
    courseId = course.id;
    const modules = [
      {
        id: randomUUID(),
        title: `Модуль ${runNamespace}`,
        lessons: [lockedLesson, previewLesson],
      },
    ];
    const structured = await admin.request.put(`/api/v1/admin/courses/${course.id}`, {
      data: { expectedUpdatedAt: course.updatedAt, course: draft, modules },
      headers: origin(baseURL),
    });
    expect(structured.status(), await structured.text()).toBe(200);

    // The preview and the price go through the editor the author uses: the preview with the
    // course form, the first price on its own afterwards (the server refuses it combined).
    const editor = await admin.newPage();
    await editor.goto(`/admin/courses/${course.id}`);
    // The per-lesson preview toggle lives on the Lessons tab; the price lives on Overview (view-3).
    await editor.getByRole('tab', { name: /Lessons|Уроки/ }).click();
    // React Aria hides the native input; the label is what a person clicks.
    await editor.getByText('Відкритий до покупки — урок 2, модуль 1').click();
    await expect(
      editor.getByRole('checkbox', { name: 'Відкритий до покупки — урок 2, модуль 1' }),
    ).toBeChecked();
    await editor.getByRole('tab', { name: /Overview|Огляд/ }).click();
    const amount = editor.getByRole('textbox', { name: 'Ціна, грн' });
    await expect(amount).toBeDisabled();
    await editor.getByRole('button', { name: 'Зберегти зміни' }).click();
    await expect(amount).toBeEnabled();
    await amount.fill('1890');
    await editor.getByRole('button', { name: 'Зберегти ціну' }).click();
    await expect(editor.getByText(/Поточна ціна: 1\s?890/)).toBeVisible();
    expect(await wcagViolations(editor)).toEqual([]);

    const stored = await admin.request.get(`/api/v1/admin/courses/${course.id}`);
    expect(stored.status(), await stored.text()).toBe(200);
    const storedTree = (await stored.json()) as {
      updatedAt: string;
      price: unknown;
      modules: Array<{ lessons: Array<{ isPreview?: boolean }> }>;
    };
    expect(storedTree.price).toEqual({ minor: 189000, currency: 'UAH' });
    expect(storedTree.modules[0]?.lessons.map((lesson) => lesson.isPreview)).toEqual([false, true]);
    const status = await admin.request.post(`/api/v1/admin/courses/${course.id}/status`, {
      data: { expectedUpdatedAt: storedTree.updatedAt, status: 'published' },
      headers: origin(baseURL),
    });
    expect(status.status(), await status.text()).toBe(200);
    token((await status.json()) as object);
  } finally {
    await admin.close();
  }

  const contentRequests: string[] = [];
  // Content of the locked lesson: its transcript and comments by path, its playback
  // session by body (the session path carries no lesson id).
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    const byPath =
      path === `/api/v1/learn/lessons/${lockedLesson.id}/transcript` ||
      path === `/api/v1/learn/lessons/${lockedLesson.id}/comments`;
    const byBody =
      path === '/api/v1/playback/sessions' && (request.postData() ?? '').includes(lockedLesson.id);
    if (byPath || byBody) contentRequests.push(path);
  });

  // Pay11 — the locked lesson: structure, price and the purchase offer, never its content.
  await page.goto(`/learn/${slug}/${lockedLesson.id}`);
  await expect(page.getByRole('heading', { level: 1, name: lockedLesson.title })).toBeVisible();
  await expect(page.getByText(/1\s?890/)).toBeVisible();
  const outline = page.getByRole('navigation', { name: 'Зміст курсу' });
  await expect(
    outline.getByRole('link', { name: new RegExp(`${lockedLesson.title}.*Після покупки`) }),
  ).toBeVisible();
  await expect(
    outline.getByRole('link', { name: new RegExp(`${previewLesson.title}.*Відкритий урок`) }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Зміст курсу', exact: true })).toHaveCount(1);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const jump = page.getByRole('link', { name: 'Зміст курсу', exact: true });
    if (width > 1024) {
      await expect(jump).toBeHidden();
    } else {
      await expect(jump).toBeVisible();
      expect((await jump.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    const rowWidthDifference = await outline.evaluate((panel) => {
      const widths = [...panel.querySelectorAll('.course-outline-lesson')].map((row) =>
        Math.abs(row.getBoundingClientRect().width - panel.clientWidth),
      );
      return widths.length === 0 ? Number.POSITIVE_INFINITY : Math.max(...widths);
    });
    expect(rowWidthDifference).toBeLessThanOrEqual(1);
  }
  const jump = page.getByRole('link', { name: 'Зміст курсу', exact: true });
  await jump.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#course-outline$/);
  await expect(outline).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 720 });

  const buy = page.getByRole('button', { name: 'Купити курс' });
  await expect(buy).toBeVisible();
  const box = await buy.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await wcagViolations(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await wcagViolations(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await overflowAtDoubleText(page)).toEqual([]);
  await expect(page.getByRole('button', { name: 'Купити курс' })).toBeVisible();
  const zoomedBox = await page.getByRole('button', { name: 'Купити курс' }).boundingBox();
  expect(zoomedBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: lockedLesson.title })).toBeVisible();
  expect(contentRequests).toEqual([]);

  // Pay11 — the preview lesson opens: no purchase offer, and its discussion is served.
  const neighbours = page.getByRole('navigation', { name: 'Навігація уроками' });
  await neighbours.getByRole('link', { name: /Наступний урок.*Відкритий урок/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: previewLesson.title })).toBeVisible();
  await expect(
    outline.getByRole('link', { name: new RegExp(`${previewLesson.title}.*Поточний урок`) }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Купити курс' })).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Обговорення' }).getByText('Коментарів ще немає.'),
  ).toBeVisible();

  // Pay13 — buying by keyboard leads to the order page, which names the pending state.
  await neighbours.getByRole('link', { name: /Попередній урок.*Після покупки/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: lockedLesson.title })).toBeVisible();
  await page.getByRole('button', { name: 'Купити курс' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/orders/[0-9a-f-]{36}\\?course=${slug}$`));
  await expect(
    page.getByText('Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Повернутися до курсу' })).toHaveAttribute(
    'href',
    `/learn/${slug}`,
  );
  expect(await wcagViolations(page)).toEqual([]);
  expect(await overflowAtDoubleText(page)).toEqual([]);
  await expect(page.getByRole('link', { name: 'Повернутися до курсу' })).toBeVisible();
  expect(contentRequests).toEqual([]);

  // SA05/M2 — one pending order per course. Returning to the locked lesson and buying again resumes
  // the SAME order (the frontend mints a fresh Idempotency-Key per attempt), never a second order
  // that could also be paid and charge the buyer twice.
  const firstOrderId = page.url().match(/\/orders\/([0-9a-f-]{36})/)?.[1];
  expect(firstOrderId).toBeTruthy();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/learn/${slug}/${lockedLesson.id}`);
  await page.getByRole('button', { name: 'Купити курс' }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${firstOrderId}\\?course=${slug}$`));

  // design-pass C3 #4 — the course page shows the price and buys from there too, resuming the
  // same pending order rather than creating a second one.
  await page.goto(`/courses/${slug}`);
  const actionBox = page.getByRole('complementary');
  await expect(actionBox.getByText(/1\s?890/)).toBeVisible();
  await actionBox.getByRole('button', { name: 'Купити курс' }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${firstOrderId}\\?course=${slug}$`));

  // Pay10 — an administrator grants the student access in the editor; the locked lesson opens.
  const grantor = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  try {
    const editor = await grantor.newPage();
    await editor.goto(`/admin/courses/${courseId}`);
    // The grant tool lives on the Access tab of the course editor (view-3 layout).
    await editor.getByRole('tab', { name: /Access|Доступ/ }).click();
    const grant = editor.getByRole('region', { name: 'Видати доступ до курсу' });
    await grant
      .getByRole('combobox', { name: 'Користувач' })
      .pressSequentially('student@courseforge');
    await editor
      .getByRole('option', { name: 'Студентка Курсу — student@courseforge.local' })
      .click();
    await grant.getByRole('textbox', { name: 'Причина' }).fill(`e2e ${runNamespace}`);
    await grant.getByRole('button', { name: 'Видати доступ' }).click();
    await expect(
      grant.getByText('Доступ видано: Студентка Курсу — student@courseforge.local.'),
    ).toBeVisible();
    expect(await wcagViolations(editor)).toEqual([]);
    // A second grant for the same learner is refused by name, not duplicated.
    await grant.getByRole('textbox', { name: 'Причина' }).fill('again');
    await grant.getByRole('button', { name: 'Видати доступ' }).click();
    await expect(grant.getByRole('alert')).toHaveText('У цього користувача вже є доступ до курсу.');
  } finally {
    await grantor.close();
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/learn/${slug}/${lockedLesson.id}`);
  await expect(page.getByRole('region', { name: 'Обговорення' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Купити курс' })).toHaveCount(0);
  await expect(page.getByText('Після покупки')).toHaveCount(0);
});

const previewHeading = 'Програма курсу змінилася';
const previewUnavailable = 'Курс більше недоступний';
const courseFailure = 'Не вдалося завантажити курс';
const previewA = 'Відкритий урок A';
const previewB = 'Відкритий урок B';
const unavailableResponse = {
  status: 503,
  json: {
    error: {
      code: 'dependency_unavailable',
      message: 'Test holds the course details read',
      requestId: 'cc-preview',
    },
  },
};

function heldRequest() {
  let release = () => {};
  const untilReleased = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { release, untilReleased };
}

async function makePreviewCourse(admin: APIRequestContext, baseURL: string, suffix: string) {
  const draft: AdminCourseWrite = {
    slug: `${runNamespace}-cc-${suffix}`,
    title: `Програма з попереднім переглядом ${suffix}`,
    summary: 'Run-scoped CC-1 browser fixture',
    description: 'Two previews in two modules.',
    instructorId: adminID,
  };
  const headers = origin(baseURL);
  const collection = '/api/v1/admin/courses';
  const created = await admin.post(collection, { data: draft, headers });
  expect(created.status(), await created.text()).toBe(201);
  let current = token(await created.json());
  cleanupCourseIDs.add(current.id);
  const path = `${collection}/${current.id}`;
  const a = { id: randomUUID(), title: previewA, isPreview: true };
  const b = { id: randomUUID(), title: previewB, isPreview: true };
  const modules = [
    { id: randomUUID(), title: 'Перший модуль', lessons: [a] },
    { id: randomUUID(), title: 'Другий модуль', lessons: [b] },
  ];
  async function save(course: AdminCourseWrite, program: AdminCourseSaveRequest['modules']) {
    const data: AdminCourseSaveRequest = {
      expectedUpdatedAt: current.updatedAt,
      course,
      modules: program,
    };
    const response = await admin.put(path, { data, headers });
    expect(response.status(), await response.text()).toBe(200);
    current = token(await response.json());
  }
  async function changeStatus(status: 'published' | 'archived') {
    const response = await admin.post(`${path}/status`, {
      data: { expectedUpdatedAt: current.updatedAt, status },
      headers,
    });
    expect(response.status(), await response.text()).toBe(200);
    current = token(await response.json());
  }

  await save(draft, modules);
  // The first price write must go through its own authoring operation.
  const paid = { ...draft, price: { minor: 189000, currency: 'UAH' as const } };
  await save(paid, modules);
  await changeStatus('published');
  return {
    id: current.id,
    slug: draft.slug,
    title: draft.title,
    path: `/courses/${draft.slug}`,
    detailAPI: `/api/v1/courses/${draft.slug}`,
    learnAPI: `/api/v1/learn/courses/${draft.slug}`,
    lessonA: `/learn/${draft.slug}/${a.id}`,
    lessonB: `/learn/${draft.slug}/${b.id}`,
    swap: () => save(paid, [...modules].reverse()),
    removePreviews: () =>
      save(
        paid,
        modules.map((module) => ({
          ...module,
          lessons: module.lessons.map((lesson) => ({ ...lesson, isPreview: false })),
        })),
      ),
    archive: () => changeStatus('archived'),
  };
}

type PreviewCourse = Awaited<ReturnType<typeof makePreviewCourse>>;
const previewTest = test.extend<{
  previewFixture: (suffix: string) => Promise<PreviewCourse>;
  guestPage: Page;
}>({
  previewFixture: async ({ browser, baseURL }, provide) => {
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const admin = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
    try {
      await provide((suffix) => makePreviewCourse(admin.request, baseURL, suffix));
    } finally {
      await admin.close();
    }
  },
  guestPage: async ({ browser, baseURL }, provide) => {
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const context = await browser.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
    });
    try {
      const page = await context.newPage();
      const finishRequestTracking = trackPageRequests(page);
      try {
        await provide(page);
      } finally {
        await finishRequestTracking();
      }
    } finally {
      await context.close();
    }
  },
});

function publicPreview(page: Page, title: string) {
  return page.getByRole('link', { name: `${title} — безкоштовний урок`, exact: true });
}

async function expectLesson(page: Page, path: string, title: string) {
  await expect(page).toHaveURL((url) => url.pathname === path && url.search === '');
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Урок після покупки' })).toHaveCount(0);
}

async function guestPreview(page: Page, course: PreviewCourse, title: string, ordinal: number) {
  await page.goto(course.path);
  const link = publicPreview(page, title);
  const href = await link.getAttribute('href');
  if (href === null) throw new Error('Missing program preview URL');
  const previewUrl = new URL(href, 'https://example.test');
  expect(previewUrl.pathname).toBe(`/learn/${course.slug}`);
  expect(previewUrl.searchParams.get('preview')).toBe(String(ordinal));
  expect(previewUrl.searchParams.get('rev')).toBeTruthy();
  await link.click();
  await expect(page).toHaveURL(
    (url) => url.pathname === '/login' && url.searchParams.get('returnTo') === href,
  );
  return href;
}

async function previewLogin(page: Page) {
  await page.getByLabel('Електронна пошта').fill(authFixtures.student.email);
  await page.getByLabel('Пароль').fill(authFixtures.student.password);
  await page.getByRole('button', { name: 'Увійти', exact: true }).click();
}

async function expectPreviewRecovery(page: Page, staleHref: string | null) {
  if (staleHref === null) throw new Error('Missing stale preview link');
  await expect(page).toHaveURL((url) => url.pathname + url.search === staleHref);
  await expect(
    page.getByRole('heading', { level: 1, name: previewHeading, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: previewA, exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: previewB, exact: true })).toHaveCount(0);
}

previewTest(
  'DP2-REV1 a signed-in non-member reads reviews on the course page from a paid preview',
  async ({ page, previewFixture }) => {
    const course = await previewFixture('nonmember-reviews');
    const learningReviewsPath = `/api/v1/learn/courses/${course.id}/reviews`;
    const learningReviewRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === learningReviewsPath)
        learningReviewRequests.push(request.url());
    });

    await page.goto(course.lessonA);
    await expectLesson(page, course.lessonA, previewA);
    const reviews = page.getByRole('region', { name: 'Відгуки', exact: true });
    const link = reviews.getByRole('link', { name: 'Читати відгуки на сторінці курсу' });
    await expect(link).toHaveAttribute('href', `${course.path}#reviews-heading`);
    await expect(reviews.getByRole('alert')).toHaveCount(0);

    await link.click();
    await expect(page).toHaveURL(
      (url) => url.pathname === course.path && url.hash === '#reviews-heading',
    );
    await expect(page.getByRole('heading', { name: 'Відгуки', exact: true })).toBeVisible();
    expect(learningReviewRequests).toEqual([]);
  },
);

previewTest(
  'CC-1 (1) a guest opens the second module preview after sign-in',
  async ({ guestPage: page, previewFixture }) => {
    const course = await previewFixture('guest');
    await page.goto(course.path);
    for (const title of [previewA, previewB]) {
      await expect(
        page
          .getByRole('listitem')
          .filter({ has: publicPreview(page, title) })
          .last()
          .getByText('Безкоштовно', { exact: true }),
      ).toBeVisible();
    }
    await guestPreview(page, course, previewB, 2);
    await previewLogin(page);
    await expectLesson(page, course.lessonB, previewB);
  },
);

previewTest(
  'CC-1 (2) reordered previews recover in place, including browser Back',
  async ({ guestPage: page, previewFixture }) => {
    const course = await previewFixture('swapped-login');
    const staleHref = await guestPreview(page, course, previewA, 1);
    await course.swap();
    await previewLogin(page);
    await expectPreviewRecovery(page, staleHref);
    const a = page.getByRole('link', { name: `${previewA} · Перший модуль` });
    await expect(page.getByRole('link', { name: `${previewB} · Другий модуль` })).toBeVisible();
    await a.click();
    await expectLesson(page, course.lessonA, previewA);
    await page.evaluate(() => history.back());
    await expectPreviewRecovery(page, staleHref);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(
      (url) => url.pathname === '/login' || url.pathname === course.path,
    );
    await expect(page.getByRole('heading', { name: previewHeading })).toHaveCount(0);
  },
);

const executePreviewSQL = promisify(execFile);
async function previewReviewFixture(course: PreviewCourse, remove: boolean) {
  // Real rows give the browser production cursors. Seed all 41 authors and reviews in one
  // round trip. Course-specific addresses also scope cleanup, including after a failed assertion.
  const sql = remove
    ? "DELETE FROM users WHERE email LIKE :'slug' || '-review-%@example.test';"
    : `
WITH authors AS (
  INSERT INTO users(id, email, display_name, role, password_hash)
  SELECT gen_random_uuid(), :'slug' || '-review-' || n || '@example.test',
         'CC reviewer ' || n, 'student', '$argon2id$v=19$m=65536,t=3,p=4$abcdefghijklmnop$abcdefghijklmnopqrstuvwxabcdefghijklmnopQRSTUVWX'
  FROM generate_series(1, 41) AS n
  RETURNING id, display_name
)
INSERT INTO discussion_reviews(id, course_id, author_id, stars, body, completed_lessons, total_lessons, created_at)
SELECT gen_random_uuid(), :'course_id'::uuid, id, 5, 'CC review by ' || display_name, 0, 2, now()
FROM authors;
`;
  await executePreviewSQL('docker', [
    'compose',
    'exec',
    '-T',
    'postgres',
    'sh',
    '-eu',
    '-c',
    `psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v "course_id=$1" -v "slug=$2" <<'SQL'
${sql}
SQL`,
    'cc-preview-reviews',
    course.id,
    course.slug,
  ]);
}

async function expectNoRequestOnHover(
  page: Page,
  link: ReturnType<Page['getByRole']>,
  path: string,
) {
  // Observe past the router's intent delay. Start listening before moving the pointer.
  const result = page
    .waitForRequest((request) => new URL(request.url()).pathname === path, {
      timeout: 500,
    })
    .then(
      () => 'requested',
      (error: unknown) => {
        if (error instanceof Error && error.name === 'TimeoutError') return 'no request';
        throw error;
      },
    );
  await link.hover();
  expect(await result).toBe('no request');
}

previewTest(
  'CC-1 (3) stale preview cancels the pending reviews page and preserves its cursor',
  async ({ page, previewFixture }) => {
    const course = await previewFixture('review-cursor');
    const held = heldRequest();
    try {
      await previewReviewFixture(course, false);
      await page.goto(course.path);
      const list = page.getByRole('list', { name: 'Відгуки про курс' });
      const items = list.getByRole('listitem');
      const more = page.getByRole('button', { name: 'Показати ще', exact: true });
      await expect(items).toHaveCount(20);
      await more.click();
      await expect(items).toHaveCount(40);
      const reviewsPath = `${course.detailAPI}/reviews`;
      let pending: Request | undefined;
      let holdNext = true;
      await page.route(
        (url) => url.pathname === reviewsPath && url.searchParams.has('cursor'),
        async (route) => {
          if (holdNext) {
            holdNext = false;
            pending = route.request();
            await held.untilReleased;
            // Release only after requestfailed confirmed the browser canceled this request.
            await route.continue().catch(() => undefined);
          } else {
            await route.continue();
          }
        },
      );
      await more.click();
      await expect.poll(() => pending?.url()).toBeTruthy();
      if (pending === undefined) throw new Error('Third reviews request was not held');
      const cursor = new URL(pending.url()).searchParams.get('cursor');
      expect(cursor).toBeTruthy();

      await course.swap();
      const stale = publicPreview(page, previewA);
      const staleHref = await stale.getAttribute('href');
      const aborted = page.waitForEvent('requestfailed', (request) => request === pending);
      await stale.click();
      await expectPreviewRecovery(page, staleHref);
      expect((await aborted).failure()?.errorText).toMatch(/ERR_ABORTED/i);
      held.release();
      const back = page.getByRole('link', { name: 'До сторінки курсу', exact: true });
      await expectNoRequestOnHover(page, back, course.detailAPI);
      await back.click();
      await expect(page.getByRole('heading', { level: 1, name: course.title })).toBeVisible();
      await expect(items).toHaveCount(40);
      await expect(more).toBeEnabled();
      const repeat = page.waitForRequest((request) => {
        const url = new URL(request.url());
        return url.pathname === reviewsPath && url.searchParams.get('cursor') === cursor;
      });
      await more.click();
      await repeat;
      await expect(items).toHaveCount(41);

      const freshA = await publicPreview(page, previewA).getAttribute('href');
      if (freshA === null) throw new Error('Missing fresh preview A link');
      expect(freshA).not.toBe(staleHref);
      expect(new URL(freshA, 'https://example.test').searchParams.get('preview')).toBe('2');
      await publicPreview(page, previewA).click();
      await expectLesson(page, course.lessonA, previewA);
      await page.evaluate(() => history.back());
      await publicPreview(page, previewB).click();
      await expectLesson(page, course.lessonB, previewB);
    } finally {
      held.release();
      await previewReviewFixture(course, true);
    }
  },
);

for (const viaBack of [false, true]) {
  for (const outcome of ['503', '404'] as const) {
    previewTest(
      `CC-1 (3а${viaBack ? ', 3г' : ''}) waits for ${outcome} on warm return by ${viaBack ? 'Back' : 'course link'}`,
      async ({ page, previewFixture }) => {
        const course = await previewFixture(`warm-${viaBack ? 'back' : 'link'}-${outcome}`);
        const learning = heldRequest();
        const details = heldRequest();
        try {
          await page.goto(course.path);
          const stale = publicPreview(page, previewA);
          const staleHref = await stale.getAttribute('href');
          await course.swap();

          // Arm the details hold before recovery can commit.
          let detailRequested = false;
          let failDetails = outcome === '503';
          await page.route(
            (url) => url.pathname === course.detailAPI,
            async (route) => {
              detailRequested = true;
              await details.untilReleased;
              if (failDetails) await route.fulfill(unavailableResponse);
              else await route.continue();
            },
          );

          // (3г) Back fires in the same frame the recovery heading commits — a MutationObserver
          // in the page, not a Playwright round trip — so cache removal deferred past the commit
          // (a passive useEffect instead of useLayoutEffect) cannot finish before Back.
          if (viaBack) {
            await page.evaluate((heading) => {
              const observer = new MutationObserver(() => {
                const seen = [...document.querySelectorAll('h1')].some(
                  (node) => node.textContent === heading,
                );
                if (!seen) return;
                observer.disconnect();
                document.documentElement.dataset['ccRecoverySeen'] = 'true';
                history.back();
              });
              observer.observe(document.body, {
                childList: true,
                subtree: true,
                characterData: true,
              });
            }, previewHeading);
          }

          // For immediate Back on a real archive, capture the fresh learning response before
          // archiving. The first public details read after recovery must see the archive.
          if (outcome === '404') {
            let learningResponseReady = false;
            await page.route(
              (url) => url.pathname === course.learnAPI,
              async (route) => {
                const response = await route.fetch();
                expect(response.status()).toBe(200);
                learningResponseReady = true;
                await learning.untilReleased;
                await route.fulfill({ response });
              },
              { times: 1 },
            );
            await stale.click();
            await expect.poll(() => learningResponseReady).toBe(true);
            await course.archive();
            learning.release();
          } else {
            await stale.click();
          }
          if (viaBack) {
            // The recovery committed (the observer saw its heading) and Back left it at once.
            await expect(page.locator('html[data-cc-recovery-seen="true"]')).toHaveCount(1);
          } else {
            await expectPreviewRecovery(page, staleHref);
            expect(detailRequested).toBe(false);
            await page.getByRole('link', { name: 'До сторінки курсу', exact: true }).click();
          }
          await expect.poll(() => detailRequested).toBe(true);
          await expect(
            page.getByRole('status').filter({ hasText: 'Завантажуємо курс' }),
          ).toBeVisible();
          await expect(
            page.getByRole('heading', { name: 'Програма курсу', exact: true }),
          ).toHaveCount(0);
          details.release();

          if (outcome === '404') {
            await expect(
              page.getByRole('heading', { level: 1, name: 'Курс не знайдено' }),
            ).toBeVisible();
            await expect(page.getByRole('heading', { name: courseFailure })).toHaveCount(0);
          } else {
            await expect(
              page.getByRole('heading', { level: 1, name: courseFailure }),
            ).toBeVisible();
            failDetails = false;
            await page.getByRole('link', { name: 'Спробувати ще раз', exact: true }).click();
            await expect(page.getByRole('heading', { level: 1, name: course.title })).toBeVisible();
            const href = await publicPreview(page, previewA).getAttribute('href');
            expect(href).not.toBe(staleHref);
            await expect(publicPreview(page, previewA)).toHaveAttribute(
              'href',
              /[?&]preview=2(?:&|$)/,
            );
          }
        } finally {
          learning.release();
          details.release();
        }
      },
    );
  }
}

previewTest(
  'CC-1 (3б, 3в) hover and a canceled learning read keep the warm course details',
  async ({ page, previewFixture }) => {
    const course = await previewFixture('cancel');
    const learning = heldRequest();
    try {
      await page.goto(course.path);
      const stale = publicPreview(page, previewA);
      const staleHref = await stale.getAttribute('href');
      await course.swap();
      let detailReads = 0;
      await page.route(
        (url) => url.pathname === course.detailAPI,
        async (route) => {
          detailReads += 1;
          await route.fulfill(unavailableResponse);
        },
      );
      await expectNoRequestOnHover(page, stale, course.learnAPI);
      expect(detailReads).toBe(0);
      await expect(stale).toHaveAttribute('href', staleHref ?? 'missing');

      let learningStarted = false;
      await page.route(
        (url) => url.pathname === course.learnAPI,
        async (route) => {
          learningStarted = true;
          await learning.untilReleased;
          await route.continue().catch(() => undefined);
        },
      );
      await stale.click();
      await expect.poll(() => learningStarted).toBe(true);
      await page.evaluate(() => history.back());
      await expect(page).toHaveURL((url) => url.pathname === course.path);
      await expect(page.getByRole('heading', { level: 1, name: course.title })).toBeVisible();
      await expect(stale).toHaveAttribute('href', staleHref ?? 'missing');
      learning.release();
      expect(detailReads).toBe(0);
      await expect(page.getByRole('heading', { name: previewHeading })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: courseFailure })).toHaveCount(0);
    } finally {
      learning.release();
    }
  },
);

previewTest(
  'CC-1 (4) changing both previews to paid leaves an empty recovery list',
  async ({ page, previewFixture }) => {
    const course = await previewFixture('empty');
    await page.goto(course.path);
    const stale = publicPreview(page, previewA);
    const staleHref = await stale.getAttribute('href');
    await course.removePreviews();
    await stale.click();
    await expectPreviewRecovery(page, staleHref);
    await expect(
      page.getByText('Зараз у курсі немає безкоштовних уроків', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Відкритий урок [AB] ·/ })).toHaveCount(0);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL((url) => url.pathname === course.path);
    await expect(page.getByRole('heading', { level: 1, name: course.title })).toBeVisible();
    await expect(page.getByRole('heading', { name: previewHeading })).toHaveCount(0);
    await expect(publicPreview(page, previewA)).toHaveCount(0);
  },
);

previewTest(
  'CC-1 (5) archiving during sign-in gives unavailable recovery',
  async ({ guestPage: page, previewFixture }) => {
    const course = await previewFixture('archive-login');
    const staleHref = await guestPreview(page, course, previewA, 1);
    await course.archive();
    await previewLogin(page);
    await expect(page).toHaveURL((url) => url.pathname + url.search === staleHref);
    await expect(page.getByRole('heading', { level: 1, name: previewUnavailable })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Перейти до каталогу' })).toHaveAttribute(
      'href',
      '/courses',
    );
    await expect(page.getByRole('heading', { name: 'Немає доступу до курсу' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: previewA })).toHaveCount(0);
  },
);
