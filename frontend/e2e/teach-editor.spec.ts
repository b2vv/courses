import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type Browser,
  type Locator,
} from '@playwright/test';
import { authStatePath } from './auth';
import { deleteE2ECourse } from './course-cleanup';

const execute = promisify(execFile);
const runNamespace = `e2e-te-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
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

function updatedAt(payload: unknown): string {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('updatedAt' in payload) ||
    typeof payload.updatedAt !== 'string'
  )
    throw new Error('Response must carry updatedAt');
  return payload.updatedAt;
}

function token(payload: unknown): { id: string; updatedAt: string } {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('id' in payload) ||
    typeof payload.id !== 'string'
  )
    throw new Error('Course response must carry id');
  return { id: payload.id, updatedAt: updatedAt(payload) };
}

async function openAs(browser: Browser, baseURL: string, role: 'student' | 'instructor' | 'admin') {
  return browser.newContext({ baseURL, storageState: authStatePath(role) });
}

type Lesson = { courseId: string; slug: string; lessonId: string; title: string };

async function createDraftLesson(
  admin: APIRequestContext,
  baseURL: string,
  label: string,
  ownerID = instructorID,
) {
  const slug = `${runNamespace}-${label}`;
  const draft = {
    slug,
    title: `Teach editor ${label} ${runNamespace}`,
    summary: 'Run-scoped teach-editor browser fixture.',
    description: 'A course created only for the teach-editor browser journey.',
    instructorId: ownerID,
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
  const title = `Урок ${label} ${runNamespace}`;
  const modules = [
    {
      id: randomUUID(),
      title: `Модуль ${label} ${runNamespace}`,
      lessons: [{ id: lessonId, title }],
    },
  ];
  const saved = await admin.put(`/api/v1/admin/courses/${initial.id}`, {
    data: { expectedUpdatedAt: initial.updatedAt, course: draft, modules },
    headers: origin(baseURL),
  });
  expect(saved.status(), await saved.text()).toBe(200);
  const current = token(await saved.json());
  return { courseId: current.id, updatedAt: current.updatedAt, slug, lessonId, title };
}

async function createPublishedLesson(
  admin: APIRequestContext,
  baseURL: string,
  label: string,
  ownerID = instructorID,
): Promise<Lesson> {
  const { updatedAt, ...lesson } = await createDraftLesson(admin, baseURL, label, ownerID);
  const published = await admin.post(`/api/v1/admin/courses/${lesson.courseId}/status`, {
    data: { expectedUpdatedAt: updatedAt, status: 'published' },
    headers: origin(baseURL),
  });
  expect(published.status(), await published.text()).toBe(200);
  // Match lesson-builder: an active member can verify the published reader path.
  await sql(
    `INSERT INTO course_grants(user_id,course_id,source,state,granted_at) VALUES (${literal(studentID)}::uuid,${literal(lesson.courseId)}::uuid,'self','active',now()) ON CONFLICT (user_id,course_id) DO NOTHING`,
  );
  return lesson;
}

async function expectForbidden(response: APIResponse, code: 'forbidden' | 'course_forbidden') {
  expect(response.status(), await response.text()).toBe(403);
  const body: unknown = await response.json();
  expect(body).toMatchObject({ error: { code } });
}

async function expectEditorReflow(root: Locator, label: string, checkPublish = false) {
  const problems = await root.evaluate(async (root, checkPublish) => {
    await document.fonts.ready;
    const problems: string[] = [];
    const width = document.documentElement.clientWidth;
    const tolerance = 1;
    const outside = (rect: DOMRect) => rect.left < -tolerance || rect.right > width + tolerance;
    const escapes = (rect: DOMRect, box: DOMRect) =>
      rect.left < box.left - tolerance ||
      rect.right > box.right + tolerance ||
      rect.top < box.top - tolerance ||
      rect.bottom > box.bottom + tolerance;
    const range = document.createRange();
    for (const element of [root, ...root.querySelectorAll('*')]) {
      if (element.closest('.ui-visually-hidden, .lesson-editor-live, [hidden]')) continue;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (rect.width <= 1 || rect.height <= 1 || style.visibility === 'hidden') continue;
      const name = element.getAttribute('aria-label') ?? element.tagName;
      if (outside(rect)) problems.push(`${name} exceeds the viewport`);
      if (
        style.overflowX !== 'visible' &&
        !element.matches('svg, input') &&
        element.clientWidth > 1 &&
        element.scrollWidth > element.clientWidth + tolerance
      ) {
        problems.push(`${name} clips content horizontally`);
      }
      if (element.matches('button, input, [role="textbox"]')) {
        if (rect.width < 44 || rect.height < 44) problems.push(`${name} is smaller than 44px`);
      }
      const keepWords = element.matches(
        'button, .lesson-editor-section-type, .lesson-editor-palette-label',
      );
      const box = element
        .closest('button, .lesson-editor-image > span, .ui-dropzone, .ui-field, .ui-modal')
        ?.getBoundingClientRect();
      for (const node of element.childNodes) {
        if (!(node instanceof Text)) continue;
        for (const word of node.data.matchAll(/\S+/g)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const lines = [...range.getClientRects()];
          if (lines.some(outside)) problems.push(`${word[0]} exceeds the viewport`);
          if (box !== undefined && lines.some((line) => escapes(line, box)))
            problems.push(`${word[0]} exceeds its control or field`);
          if (keepWords && new Set(lines.map((line) => line.top)).size > 1)
            problems.push(`${word[0]} splits inside a word`);
        }
      }
    }
    const mode = root.querySelector('.lesson-editor-meta .ui-segmented');
    if (mode !== null) {
      const bounds = mode.getBoundingClientRect();
      const active = mode.querySelector('.ui-segment[data-selected]')?.getBoundingClientRect();
      if (active === undefined || escapes(active, bounds)) {
        problems.push('Active mode segment exceeds its container');
      }
      const rows = [...mode.querySelectorAll('.ui-segment')].map((segment) =>
        segment.getBoundingClientRect(),
      );
      const [first, second] = rows;
      if (
        first !== undefined &&
        second !== undefined &&
        second.top > first.top + tolerance &&
        (Math.abs(first.width - second.width) > tolerance ||
          parseFloat(getComputedStyle(mode).borderTopLeftRadius) > first.height / 2 + tolerance)
      ) {
        problems.push('Stacked mode segments need equal widths and panel corners');
      }
    }
    if (checkPublish) {
      for (const actions of root.querySelectorAll('.lesson-editor-section-actions')) {
        const buttons = [...actions.querySelectorAll('button')];
        const tops = buttons.map((button) => button.getBoundingClientRect().top);
        if (tops.length !== 3 || Math.max(...tops) - Math.min(...tops) > tolerance) {
          problems.push('Section actions do not share one row');
        }
        const identity = actions.previousElementSibling?.getBoundingClientRect();
        if (
          window.innerWidth === 1024 &&
          identity !== undefined &&
          actions.getBoundingClientRect().top > identity.bottom + tolerance
        ) {
          problems.push('Section actions moved below the identity beside the sidebar');
        }
        const arrows = buttons.slice(0, 2);
        if (
          arrows.some((arrow) => arrow.getAttribute('aria-disabled') === 'true') &&
          new Set(
            arrows.map((arrow) => getComputedStyle(arrow.querySelector('svg') ?? arrow).color),
          ).size !== 2
        ) {
          problems.push('Unavailable and available arrows have the same color');
        }
      }
      // The focus ring is drawn up to 6px outside a tile, so touching tiles would cover it.
      for (const palette of root.querySelectorAll('.lesson-editor-palette')) {
        const tiles = [...palette.querySelectorAll('button')].map((tile) =>
          tile.getBoundingClientRect(),
        );
        for (const [index, tile] of tiles.entries()) {
          const next = tiles[index + 1];
          if (next === undefined) continue;
          const gap = Math.max(next.left - tile.right, next.top - tile.bottom);
          if (gap < 6) problems.push(`Palette tiles are ${gap}px apart`);
        }
      }
      const publish = root.querySelector('.lesson-editor-actions .ui-button--primary');
      const rect = publish?.getBoundingClientRect();
      if (
        publish !== document.activeElement ||
        rect === undefined ||
        outside(rect) ||
        rect.top < -tolerance ||
        rect.bottom > window.innerHeight + tolerance
      ) {
        problems.push('Tab did not reach Publish fully inside the viewport');
      }
    }
    return problems;
  }, checkPublish);
  expect(problems, label).toEqual([]);
}

test('D3 lesson editor and preview reflow on phones and around the sidebar with enlarged text', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const admin = await openAs(browser, baseURL, 'admin');
  const instructor = await openAs(browser, baseURL, 'instructor');
  let releaseDraft = () => {};
  const draftReady = new Promise<void>((resolve) => {
    releaseDraft = resolve;
  });
  try {
    const lesson = await createDraftLesson(admin.request, baseURL, 'reflow');
    const page = await instructor.newPage();
    const content = { blocks: [{ type: 'paragraph', spans: [{ text: 'Матеріали уроку' }] }] };
    const image = {
      type: 'image',
      imageId: randomUUID(),
      contentType: 'image/png',
      alt: 'Приклад зображення',
    };
    const document = {
      schemaVersion: 1,
      locale: 'uk',
      sections: [
        { id: 'video', type: 'video' },
        { id: 'text', type: 'text', content },
        { id: 'image', ...image },
        {
          id: 'row',
          type: 'row',
          columns: [
            { id: 'first', type: 'text', content },
            { id: 'second', ...image },
            { id: 'third', type: 'text', content },
          ],
        },
        { id: 'task', type: 'task', content },
      ],
    };
    const path = `/api/v1/teach/lessons/${lesson.lessonId}/document`;
    let savedAt: string | null = null;
    await page.route(
      (url) => url.pathname === path,
      async (route) => {
        await draftReady;
        if (route.request().method() === 'GET') {
          await route.fulfill({ json: { document, updatedAt: savedAt } });
        } else if (savedAt === null) {
          savedAt = new Date().toISOString();
          await route.fulfill({ json: { updatedAt: savedAt } });
        } else {
          await route.fulfill({ status: 409, json: { error: { code: 'document_conflict' } } });
        }
      },
    );
    await page.route(`**/media/i/${image.imageId}.png`, (route) =>
      route.fulfill({ contentType: 'image/png', body: onePixelPng }),
    );
    await page.goto(`/teach/courses/${lesson.courseId}/lessons/${lesson.lessonId}`);
    const editor = page.locator('.lesson-editor');
    const phoneWidths = [390, 320];
    const sidebarWidths = [833, 1024];
    const viewports = async (check: (label: string) => Promise<void>, wider = false) => {
      for (const size of [100, 200]) {
        const zoom =
          size === 200
            ? await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
            : null;
        for (const width of size === 200 && wider
          ? [...phoneWidths, ...sidebarWidths]
          : phoneWidths) {
          await page.setViewportSize({ width, height: 900 });
          await check(`${width}px at ${size}%`);
        }
        await zoom?.evaluate((style) => style.parentNode?.removeChild(style));
      }
    };

    await expect(editor.locator('.ui-skeleton')).toBeVisible();
    await viewports((label) => expectEditorReflow(editor, `Loading at ${label}`));
    releaseDraft();
    await expect(editor.getByRole('heading', { name: lesson.title })).toBeVisible();
    await expect(editor.locator('.lesson-editor-section')).toHaveCount(5);
    await expect(editor.locator('.lesson-editor-column')).toHaveCount(3);
    const textToolbar = editor.locator('[data-type="text"]').getByRole('toolbar');
    const openLink = textToolbar.getByRole('button', { name: 'Посилання', exact: true });
    await expect(openLink).toBeVisible();
    const save = editor.getByRole('button', { name: 'Зберегти чернетку' });
    await save.click();
    await expect(editor.getByText('Чернетку збережено', { exact: true })).toBeVisible();
    await save.click();
    await expect(editor.getByRole('alert')).toContainText('Документ змінили в іншому місці.');

    await viewports(async (label) => {
      await save.focus();
      await page.keyboard.press('Tab');
      await expectEditorReflow(editor, `Edit at ${label}`, true);
    }, true);
    const actions = editor.locator('.lesson-editor-section-actions');
    for (const forcedColors of ['none', 'active'] as const) {
      await page.emulateMedia({ forcedColors });
      for (const [section, unavailable] of [
        [actions.first(), 0],
        [actions.last(), 1],
      ] as const) {
        const arrow = section.getByRole('button').nth(unavailable);
        const other = section.getByRole('button').nth(1 - unavailable);
        const color = (button: Locator) =>
          button.locator('svg').evaluate((icon) => getComputedStyle(icon).color);
        await expect(arrow).toHaveAttribute('aria-disabled', 'true');
        await expect(other).not.toHaveAttribute('aria-disabled', 'true');
        const resting = await color(arrow);
        expect(resting, `Arrow colors with forced colors ${forcedColors}`).not.toBe(
          await color(other),
        );
        await arrow.hover();
        expect(await color(arrow)).toBe(resting);
        await other.focus();
        await page.keyboard.press(unavailable === 0 ? 'Shift+Tab' : 'Tab');
        await expect(arrow).toBeFocused();
        await expect(arrow).toHaveCSS('outline-style', 'solid');
      }
    }
    await page.emulateMedia({ forcedColors: 'none' });

    await openLink.click();
    const dialog = page.getByRole('dialog', { name: 'Додати посилання' });
    await expect(dialog.getByRole('textbox', { name: 'Адреса посилання' })).toBeVisible();
    const modal = page.locator('.ui-modal').filter({ has: dialog });
    await viewports((label) => expectEditorReflow(modal, `Link form at ${label}`));
    await page.keyboard.press('Escape');

    await editor.getByRole('radio', { name: 'Перегляд' }).click();
    const preview = editor.locator('.lesson-editor-preview');
    await expect(preview.locator('.lesson-document-text')).toHaveText('Матеріали уроку');
    await expect(preview.locator('.lesson-document-row > *')).toHaveCount(3);
    await viewports((label) => expectEditorReflow(editor, `Preview at ${label}`), true);
  } finally {
    releaseDraft();
    await instructor.close();
    await admin.close();
  }
});

test('T9 owner opens a lesson from teach, edits and publishes it for a member', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const admin = await openAs(browser, baseURL, 'admin');
  const instructor = await openAs(browser, baseURL, 'instructor');
  const student = await openAs(browser, baseURL, 'student');
  try {
    const lesson = await createPublishedLesson(admin.request, baseURL, 'owner');
    const page = await instructor.newPage();
    const adminRequests: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/admin/') || path.startsWith('/api/v1/admin/')) adminRequests.push(path);
    });
    await page.goto(`/teach/courses/${lesson.courseId}`);
    const workspace = page.locator('.teach-workspace');
    await workspace.getByRole('tab', { name: /^Програма/ }).click();
    const link = workspace.getByRole('tabpanel').getByRole('link', {
      name: `Редагувати урок «${lesson.title}»`,
      exact: true,
    });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      'href',
      `/teach/courses/${lesson.courseId}/lessons/${lesson.lessonId}`,
    );
    await link.click();
    await expect(page).toHaveURL(
      new URL(`/teach/courses/${lesson.courseId}/lessons/${lesson.lessonId}`, baseURL).href,
    );
    await expect(page.getByRole('heading', { name: 'Редактор уроку' })).toBeVisible();
    await page
      .getByRole('group', { name: 'Додати секцію' })
      .getByRole('button', { name: 'Текст' })
      .click();
    const content = `Практика teach editor ${runNamespace}`;
    const textbox = page.getByRole('textbox', { name: 'Текст' });
    await textbox.click();
    await textbox.pressSequentially(content);
    const published = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/v1/teach/lessons/${lesson.lessonId}/document/publish` &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Опублікувати' }).click();
    expect((await published).status()).toBe(200);
    await expect(page.getByText('Урок опубліковано', { exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);

    const reloaded = await instructor.request.get(
      `/api/v1/teach/lessons/${lesson.lessonId}/document`,
    );
    expect(reloaded.status(), await reloaded.text()).toBe(200);
    const body: unknown = await reloaded.json();
    expect(body).toMatchObject({
      document: {
        sections: [
          {
            type: 'text',
            content: { blocks: [{ type: 'paragraph', spans: [{ text: content }] }] },
          },
        ],
      },
    });
    expect(adminRequests).toEqual([]);

    const reader = await student.newPage();
    await reader.goto(`/learn/${lesson.slug}/${lesson.lessonId}`);
    await expect(
      reader.getByRole('region', { name: 'Матеріали уроку' }).getByText(content, { exact: true }),
    ).toBeVisible();
  } finally {
    await student.close();
    await instructor.close();
    await admin.close();
  }
});

test('T5 non-owner instructor is refused by every teach operation; T6 student cannot read the tree', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('baseURL is required');
  const admin = await openAs(browser, baseURL, 'admin');
  const instructor = await openAs(browser, baseURL, 'instructor');
  const student = await openAs(browser, baseURL, 'student');
  try {
    const otherOwnerID = randomUUID();
    // Only the owner identity is needed; reuse a valid seed hash without logging it or signing in.
    await sql(`INSERT INTO users(id,email,display_name,role,password_hash,email_verified)
      SELECT ${literal(otherOwnerID)}::uuid,${literal(`${runNamespace}-owner@example.test`)},
        ${literal(`Owner ${runNamespace}`)},'instructor',password_hash,true
      FROM users WHERE id=${literal(instructorID)}::uuid`);
    const lesson = await createPublishedLesson(admin.request, baseURL, 'non-owner', otherOwnerID);
    const document = { schemaVersion: 1, locale: 'uk', sections: [] };
    // A real saved token makes both denied mutations valid requests, not parser failures.
    const saved = await admin.request.put(`/api/v1/admin/lessons/${lesson.lessonId}/document`, {
      data: { expectedUpdatedAt: null, document },
      headers: origin(baseURL),
    });
    expect(saved.status(), await saved.text()).toBe(200);
    const expectedUpdatedAt = updatedAt(await saved.json());
    const path = `/api/v1/teach/lessons/${lesson.lessonId}`;
    await expectForbidden(await instructor.request.get(`${path}/document`), 'forbidden');
    await expectForbidden(
      await instructor.request.put(`${path}/document`, {
        data: { expectedUpdatedAt, document },
        headers: origin(baseURL),
      }),
      'forbidden',
    );
    await expectForbidden(
      await instructor.request.post(`${path}/document/publish`, {
        data: { expectedUpdatedAt },
        headers: origin(baseURL),
      }),
      'forbidden',
    );
    await expectForbidden(
      await instructor.request.post(`${path}/images`, {
        multipart: {
          file: { name: `${runNamespace}.png`, mimeType: 'image/png', buffer: onePixelPng },
        },
        headers: origin(baseURL),
      }),
      'forbidden',
    );
    await expectForbidden(
      await instructor.request.get(`/api/v1/teach/courses/${lesson.courseId}`),
      'course_forbidden',
    );
    await expectForbidden(
      await student.request.get(`/api/v1/teach/courses/${lesson.courseId}`),
      'forbidden',
    );
  } finally {
    await student.close();
    await instructor.close();
    await admin.close();
  }
});
