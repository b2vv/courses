import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { expect, test, type APIRequestContext } from '@playwright/test';
import axe from 'axe-core';
import { authStatePath } from './auth';
import { deleteE2ECourse } from './course-cleanup';
import { expectLessonSectionGaps, reviewSectionGaps } from './learn-layout';

const execute = promisify(execFile);
const runNamespace = `e2e-lb-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
const instructorID = '40000000-0000-4000-8000-000000000002';
const studentID = '40000000-0000-4000-8000-000000000001';
// Module state is local to this Playwright worker, including when a failed test stops it.
const cleanupCourseIDs = new Set<string>();

test.afterAll(async () => {
  test.setTimeout(60_000);
  const results = await Promise.allSettled([...cleanupCourseIDs].map(deleteE2ECourse));
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (failures.length > 0) throw new AggregateError(failures, 'Course cleanup failed');
});

// A 1×1 PNG: valid magic bytes and decodable dimensions, enough for the upload and the serve path.
const onePixelPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

function origin(baseURL: string) {
  return { Origin: new URL(baseURL).origin };
}

function literal(value: string) {
  return `'${value.replaceAll("'", "''")}'`;
}

async function sql(statement: string) {
  await execute('docker', [
    'compose',
    'exec',
    '-T',
    'postgres',
    'psql',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    'courses',
    '-d',
    'courses',
    '-c',
    statement,
  ]);
}

function token(body: object): { id: string; updatedAt: string } {
  const value = body as { id: string; updatedAt: string };
  return { id: value.id, updatedAt: value.updatedAt };
}

type Lesson = { courseId: string; slug: string; lessonId: string };

async function createPublishedLesson(
  admin: APIRequestContext,
  baseURL: string,
  label: string,
): Promise<Lesson> {
  const slug = `${runNamespace}-${label}`;
  const draft = {
    slug,
    title: `Конструктор уроку ${label} ${runNamespace}`,
    summary: 'Run-scoped lesson-builder browser fixture.',
    description: 'A course created only for the lesson-builder browser journey.',
    instructorId: instructorID,
  };
  const created = await admin.post('/api/v1/admin/courses', {
    data: draft,
    headers: origin(baseURL),
  });
  const body: unknown = await created.json();
  if (typeof body !== 'object' || body === null || !('id' in body) || typeof body.id !== 'string')
    throw new Error('Course response must carry id');
  cleanupCourseIDs.add(body.id);
  expect(created.status(), await created.text()).toBe(201);
  const initial = token(body);
  const lessonId = randomUUID();
  const modules = [
    {
      id: randomUUID(),
      title: `Модуль ${label}`,
      lessons: [{ id: lessonId, title: `Урок ${label}` }],
    },
  ];
  const saved = await admin.put(`/api/v1/admin/courses/${initial.id}`, {
    data: { expectedUpdatedAt: initial.updatedAt, course: draft, modules },
    headers: origin(baseURL),
  });
  expect(saved.status(), await saved.text()).toBe(200);
  const current = token((await saved.json()) as object);
  const published = await admin.post(`/api/v1/admin/courses/${current.id}/status`, {
    data: { expectedUpdatedAt: current.updatedAt, status: 'published' },
    headers: origin(baseURL),
  });
  expect(published.status(), await published.text()).toBe(200);
  // Free published course: the student must be an active member to consume and to load images.
  await sql(
    `INSERT INTO course_grants(user_id,course_id,source,state,granted_at) VALUES (${literal(studentID)}::uuid,${literal(initial.id)}::uuid,'self','active',now()) ON CONFLICT (user_id,course_id) DO NOTHING`,
  );
  return { courseId: initial.id, slug, lessonId };
}

test('an admin builds a document, publishes it, and a member sees it rendered with its image', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const adminContext = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  const admin = await adminContext.newPage();
  const lesson = await createPublishedLesson(adminContext.request, baseURL, 'read');

  await admin.goto(`/admin/courses/${lesson.courseId}/lessons/${lesson.lessonId}`);
  await expect(admin.getByRole('heading', { name: 'Редактор уроку' })).toBeVisible();

  // Text section with a heading.
  await admin
    .getByRole('group', { name: 'Додати секцію' })
    .getByRole('button', { name: 'Текст' })
    .click();
  const textbox = admin.getByRole('textbox', { name: 'Текст' });
  await textbox.click();
  await textbox.pressSequentially('Замовляння практики');

  // Image section: upload the pixel and describe it.
  await admin
    .getByRole('group', { name: 'Додати секцію' })
    .getByRole('button', { name: 'Зображення' })
    .click();
  // The accessible name lives on the upload button; the RAC FileTrigger input is hidden and
  // unlabelled by design, so drive setInputFiles through the file input inside the image section.
  await admin.locator('.lesson-editor-image input[type="file"]').setInputFiles({
    name: 'practice.png',
    mimeType: 'image/png',
    buffer: onePixelPng,
  });
  await expect(admin.locator('.lesson-editor-image-preview')).toBeVisible();
  await admin.getByLabel('Опис зображення').fill('Схема практики');

  // Task section.
  await admin
    .getByRole('group', { name: 'Додати секцію' })
    .getByRole('button', { name: 'Завдання' })
    .click();
  const taskBox = admin.getByRole('textbox', { name: 'Завдання' });
  await taskBox.click();
  await taskBox.pressSequentially('Виконайте вправу');

  await admin.getByRole('button', { name: 'Опублікувати' }).click();
  // No error surfaced by the save+publish.
  await expect(admin.getByRole('alert')).toHaveCount(0);

  // The member reads the published lesson.
  const studentContext = await browser.newContext({
    baseURL,
    storageState: authStatePath('student'),
  });
  const student = await studentContext.newPage();
  const imageResponse = student.waitForResponse((response) =>
    /\/media\/i\/[0-9a-f-]+\.png$/.test(new URL(response.url()).pathname),
  );
  await student.goto(`/learn/${lesson.slug}/${lesson.lessonId}`);

  const region = student.getByRole('region', { name: 'Матеріали уроку' });
  await expect(region.getByText('Замовляння практики')).toBeVisible();
  await expect(region.getByText('Виконайте вправу')).toBeVisible();
  const image = region.getByRole('img', { name: 'Схема практики' });
  await expect(image).toBeVisible();
  expect((await imageResponse).status()).toBe(200);
  // The image actually decoded in the browser, so the gated /media/i serve really delivered bytes.
  expect(await image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);

  await adminContext.close();
  await studentContext.close();
});

test('reordering a section by keyboard keeps focus on its control, and the editor passes axe at 200% zoom', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const adminContext = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  const admin = await adminContext.newPage();
  const lesson = await createPublishedLesson(adminContext.request, baseURL, 'a11y');

  await admin.goto(`/admin/courses/${lesson.courseId}/lessons/${lesson.lessonId}`);
  await expect(admin.getByRole('heading', { name: 'Редактор уроку' })).toBeVisible();
  const addGroup = admin.getByRole('group', { name: 'Додати секцію' });
  await addGroup.getByRole('button', { name: 'Відео' }).click();
  await addGroup.getByRole('button', { name: 'Зображення' }).click();

  // Focus the second section's move-up control and activate it by keyboard.
  const sections = admin.locator('.lesson-editor-section');
  await expect(sections).toHaveCount(2);
  const moveUp = sections.nth(1).getByRole('button', { name: 'Пересунути вгору' });
  await moveUp.focus();
  await admin.keyboard.press('Enter');

  // The image is now first, and focus never fell to <body> (the isDisabled trap) — it stays on a button.
  await expect(sections.first()).toHaveAttribute('data-type', 'image');
  const focusedTag = await admin.evaluate(() => document.activeElement?.tagName.toLowerCase());
  expect(focusedTag).toBe('button');

  await admin.addScriptTag({ content: axe.source });
  await admin.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const violations = await admin.evaluate(async () => {
    const result = await (window as unknown as { axe: typeof axe }).axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'],
    });
    return result.violations.map((violation) => violation.id);
  });
  expect(violations).toEqual([]);

  await sections.first().getByRole('button', { name: 'Видалити секцію' }).click();
  await admin
    .getByRole('dialog', { name: 'Видалити секцію?', exact: true })
    .getByRole('button', { name: 'Видалити секцію', exact: true })
    .click();
  await expect(sections).toHaveCount(1);
  await expect
    .poll(() => admin.evaluate(() => document.activeElement === document.body))
    .toBe(false);

  await adminContext.close();
});

test('a bullet list survives save, reload and publish, and renders for the member (SA02/H2)', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const adminContext = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  const lesson = await createPublishedLesson(adminContext.request, baseURL, 'bullet');

  // A bullet list (ordered:false) is the case H2 broke: the server dropped
  // `ordered` for it, and the strict reader schema then rejected the document.
  // An ordered list is included alongside to prove numbered lists still survive.
  const document = {
    schemaVersion: 1,
    locale: 'uk',
    sections: [
      {
        id: 'steps',
        type: 'text',
        content: {
          blocks: [
            {
              type: 'list',
              ordered: false,
              items: [[{ text: 'Перший пункт' }], [{ text: 'Другий пункт' }]],
            },
            {
              type: 'list',
              ordered: true,
              items: [[{ text: 'Крок перший' }], [{ text: 'Крок другий' }]],
            },
          ],
        },
      },
    ],
  };

  // Save the draft through the production API, then reload it (getDraft re-marshals
  // the domain struct — the exact path that dropped ordered:false) and publish.
  const saved = await adminContext.request.put(
    `/api/v1/admin/lessons/${lesson.lessonId}/document`,
    { data: { expectedUpdatedAt: null, document }, headers: origin(baseURL) },
  );
  expect(saved.status(), await saved.text()).toBe(200);
  const savedAt = ((await saved.json()) as { updatedAt: string }).updatedAt;
  const reloaded = await adminContext.request.get(
    `/api/v1/admin/lessons/${lesson.lessonId}/document`,
  );
  expect(reloaded.status(), await reloaded.text()).toBe(200);
  const published = await adminContext.request.post(
    `/api/v1/admin/lessons/${lesson.lessonId}/document/publish`,
    { data: { expectedUpdatedAt: savedAt }, headers: origin(baseURL) },
  );
  expect(published.status(), await published.text()).toBe(200);

  // The member renders the published lesson: the browser zod-parses getPublished.
  // Before the fix this failed for the bullet list and the materials never rendered.
  const studentContext = await browser.newContext({
    baseURL,
    storageState: authStatePath('student'),
  });
  const student = await studentContext.newPage();
  await student.goto(`/learn/${lesson.slug}/${lesson.lessonId}`);
  const region = student.getByRole('region', { name: 'Матеріали уроку' });
  await expect(region.getByText('Перший пункт')).toBeVisible();
  await expect(region.getByText('Другий пункт')).toBeVisible();
  await expect(region.getByText('Крок перший')).toBeVisible();
  // The bullet list is an unordered list (ul), the numbered one an ordered list (ol).
  await expect(region.locator('ul')).toContainText('Перший пункт');
  await expect(region.locator('ol')).toContainText('Крок перший');
  await expect(student.getByRole('region', { name: 'Транскрипт' })).toHaveCount(0);
  await student.setViewportSize({ width: 1440, height: 900 });
  await expectLessonSectionGaps(student, [
    ['.lesson-document', '.discussion-panel > h2'],
    ...reviewSectionGaps,
  ]);

  await adminContext.close();
  await studentContext.close();
});

test('a saved but unpublished draft stays invisible to the member', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const adminContext = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  const admin = await adminContext.newPage();
  const lesson = await createPublishedLesson(adminContext.request, baseURL, 'draft');

  await admin.goto(`/admin/courses/${lesson.courseId}/lessons/${lesson.lessonId}`);
  await admin
    .getByRole('group', { name: 'Додати секцію' })
    .getByRole('button', { name: 'Текст' })
    .click();
  const textbox = admin.getByRole('textbox', { name: 'Текст' });
  await textbox.click();
  await textbox.pressSequentially('Чернетка, яку не публікували');
  await admin.getByRole('button', { name: 'Зберегти чернетку' }).click();
  await expect(admin.getByRole('alert')).toHaveCount(0);

  const studentContext = await browser.newContext({
    baseURL,
    storageState: authStatePath('student'),
  });
  const student = await studentContext.newPage();
  await student.goto(`/learn/${lesson.slug}/${lesson.lessonId}`);
  // The lesson page loads (its outline is always present), but the never-published draft text is
  // absent: the member only ever sees published_body.
  await expect(student.getByRole('heading', { name: 'Зміст курсу' })).toBeVisible();
  await expect(student.getByText('Чернетка, яку не публікували')).toHaveCount(0);

  await adminContext.close();
  await studentContext.close();
});

test('an admin confirms material deletion and the material stays removed after reload', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const adminContext = await browser.newContext({ baseURL, storageState: authStatePath('admin') });
  try {
    const { courseId } = await createPublishedLesson(adminContext.request, baseURL, 'material');
    const admin = await adminContext.newPage();
    await admin.goto(`/admin/courses/${courseId}`);
    const lessonsTab = admin.getByRole('tab', { name: 'Уроки', exact: true });
    await lessonsTab.click();
    const library = admin.getByRole('region', { name: 'Матеріали курсу', exact: true });
    const label = 'Посібник для видалення';

    await library.getByRole('button', { name: 'Додати матеріал', exact: true }).click();
    await library.getByRole('textbox', { name: 'Назва матеріалу', exact: true }).fill(label);
    await library
      .getByRole('textbox', { name: 'Посилання', exact: true })
      .fill('https://example.com/guide');
    await library.getByRole('button', { name: 'Зберегти матеріал', exact: true }).click();
    const material = library.getByRole('link', { name: label, exact: true });
    await expect(material).toBeVisible();

    await library
      .getByRole('button', { name: `Видалити матеріал «${label}»`, exact: true })
      .click();
    const dialog = admin.getByRole('dialog', { name: 'Видалити матеріал?', exact: true });
    await expect(dialog).toContainText(label);
    await dialog.getByRole('button', { name: 'Видалити', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const empty = library.getByText('Матеріалів ще немає.', { exact: true });
    await expect(material).toHaveCount(0);
    await expect(empty).toBeVisible();

    await admin.reload();
    await lessonsTab.click();
    await expect(empty).toBeVisible();
    await expect(material).toHaveCount(0);
  } finally {
    await adminContext.close();
  }
});
