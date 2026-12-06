import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Locator,
  type Page,
} from '@playwright/test';
import axe from 'axe-core';
import type { DiscussionComment } from '../src/modules/discussion';
import type { AdminCourseTree } from '../src/adapters/api/generated/models';
import { authStatePath } from './auth';
import { contractField } from './contract';
import { deleteE2ECourse } from './course-cleanup';

function holdRequest() {
  let release = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

const runNamespace = `e2e-discussion-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
// Module state is local to this Playwright worker, including when a failed test stops it.
const cleanupCourseIDs = new Set<string>();
const instructorID = '40000000-0000-4000-8000-000000000002';
// The seeded student fixture; after the enrollment phase, commenting needs active membership.
const studentID = '40000000-0000-4000-8000-000000000001';
const shortVideo = path.join(
  import.meta.dirname,
  '..',
  'playwright',
  '.fixtures',
  'e2e-640x360.mp4',
);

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

async function createCourse(
  request: APIRequestContext,
  baseURL: string,
  slug: string,
  lessonID: string,
  title: string,
): Promise<CourseToken> {
  const draft = {
    slug,
    title,
    summary: 'Run-scoped discussion course.',
    description: 'A course created by the discussion browser journey.',
    instructorId: instructorID,
  };
  const created = await request.post('/api/v1/admin/courses', {
    data: draft,
    headers: origin(baseURL),
  });
  expect(created.status(), await created.text()).toBe(201);
  const body: unknown = await created.json();
  if (typeof body !== 'object' || body === null || !('id' in body) || typeof body.id !== 'string')
    throw new Error('Course response must carry id');
  cleanupCourseIDs.add(body.id);
  const course = token(body);
  const moduleID = randomUUID();
  const saved = await request.put(`/api/v1/admin/courses/${course.id}`, {
    data: {
      expectedUpdatedAt: course.updatedAt,
      course: draft,
      modules: [
        {
          id: moduleID,
          title: `Модуль ${runNamespace}`,
          lessons: [{ id: lessonID, title: `Урок ${runNamespace}` }],
        },
      ],
    },
    headers: origin(baseURL),
  });
  expect(saved.status(), await saved.text()).toBe(200);
  const result = token((await saved.json()) as object);
  return result;
}

async function publishVideo(page: Page, course: CourseToken, lessonID: string, slug: string) {
  await page.goto(`/admin/courses/${course.id}`);
  await page.getByRole('tab', { name: /Lessons|Уроки/ }).click();
  const lesson = page
    .getByRole('group', { name: 'Модуль 1', exact: true })
    .getByRole('group', { name: 'Урок 1', exact: true });
  await expect(
    lesson.getByRole('button', { name: /^(Завантажити відео|Замінити відео)$/ }),
  ).toBeVisible();
  const minted = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/v1/admin/lessons/${lessonID}/video` &&
      response.request().method() === 'POST',
  );
  await lesson
    .locator('input[type="file"]:not(.admin-audio-field input)')
    .setInputFiles(shortVideo);
  expect((await minted).status()).toBe(201);
  await expect
    .poll(
      async () => {
        const listed = await page.request.get(`/api/v1/admin/courses/${course.id}/videos`);
        if (listed.status() !== 200) return `http ${listed.status()}`;
        const body = (await listed.json()) as { items?: { state?: unknown }[] };
        return body.items?.[0]?.state ?? 'absent';
      },
      { timeout: 240_000, intervals: [1_000] },
    )
    .toBe('ready');
  const response = await page.request.post(`/api/v1/admin/courses/${course.id}/status`, {
    data: { expectedUpdatedAt: course.updatedAt, status: 'published' },
    headers: origin(new URL(page.url()).origin),
  });
  expect(response.status(), await response.text()).toBe(200);
  token((await response.json()) as object);
  // Commenting requires active membership after the enrollment phase: admin-grant the student onto
  // this course (enroll the fixture, not loosen the gate).
  const enrolled = await page.request.post(`/api/v1/admin/courses/${course.id}/grants`, {
    data: { userId: studentID, reason: 'e2e discussion access for the commenting student' },
    headers: origin(new URL(page.url()).origin),
  });
  expect(enrolled.status(), await enrolled.text()).toBe(201);
  await page.goto(`/learn/${slug}/${lessonID}`);
}

async function openAs(browser: Browser, baseURL: string, role: 'student' | 'instructor' | 'admin') {
  return browser.newContext({ baseURL, storageState: authStatePath(role) });
}

async function publishThroughUI(page: Page, body: string, withMoment = false) {
  const panel = page.getByRole('region', { name: /Discussion|Обговорення/ });
  const composer = panel.locator('.discussion-compose').getByRole('textbox');
  if (withMoment) {
    await page.getByRole('button', { name: /^(Play|Відтворити)$/ }).click();
    await expect(panel.getByRole('button', { name: /^(Add moment|Додати момент) / })).toBeVisible();
    await page.evaluate(() => {
      const video = document.querySelector('video');
      if (video === null) throw new Error('video is absent');
      video.currentTime = 1;
      video.dispatchEvent(new Event('timeupdate'));
    });
    await panel.getByRole('button', { name: /^(Add moment|Додати момент) / }).click();
  }
  await composer.fill(body);
  await panel.getByRole('button', { name: /Publish|Опублікувати/ }).click();
  // Same trap as postedReply(): the composer textarea sits inside the panel and mirrors the typed
  // body, so a panel-wide getByText could pass before the server answered. The threads list is
  // the output.
  await expect(
    panel.getByRole('list', { name: /Discussion|Обговорення/ }).getByText(body, { exact: true }),
  ).toBeVisible();
}

function commentCard(page: Page, body: string) {
  const panel = page.getByRole('region', { name: /Discussion|Обговорення/ });
  return panel.locator('article').filter({ hasText: body }).first();
}

async function confirmCommentDeletion(card: Locator) {
  const deleteButton = card.getByRole('button', { name: /^(Delete|Видалити)$/ });
  await deleteButton.click();
  const dialog = card.page().getByRole('dialog', {
    name: /^(Delete this comment\?|Видалити коментар\?)$/,
  });
  await expect(dialog.getByRole('button', { name: /^(Cancel|Скасувати)$/ })).toBeFocused();
  await dialog.getByRole('button', { name: /^(Delete|Видалити)$/ }).click();
  await expect(dialog).toBeHidden();
}

// A posted reply lives in the thread's nested list BESIDE the root article, never inside it
// (DiscussionPanel renders <li><article>root + reply form</article><ol>replies</ol></li>). The earlier
// `rootCard.getByText(reply)` passed on every local gate since 2026-09-29 by matching the reply
// TEXTAREA — React mirrors a controlled value into the textarea's text content — while the form was
// still open, and failed on the first 2 vCPU CI run (2026-10-07) where the form had closed before
// the first poll. Scoping to the thread's list is what asserts the reply the server returned.
function postedReply(page: Page, root: string, reply: string) {
  const panel = page.getByRole('region', { name: /Discussion|Обговорення/ });
  return panel
    .getByRole('listitem')
    .filter({ hasText: root })
    .first()
    .getByRole('list')
    .getByText(reply, { exact: true });
}

test.afterAll(async () => {
  test.setTimeout(60_000);
  const results = await Promise.allSettled([...cleanupCourseIDs].map(deleteE2ECourse));
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (failures.length > 0) throw new AggregateError(failures, 'Course cleanup failed');
});

test.describe('discussion branches', () => {
  test('K19 publishes a timestamped comment, seeks, and replies', async ({ browser, baseURL }) => {
    test.setTimeout(300_000);
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const lessonID = randomUUID();
    const slug = `${runNamespace}-published`;
    const admin = await openAs(browser, baseURL, 'admin');
    const student = await openAs(browser, baseURL, 'student');
    const instructor = await openAs(browser, baseURL, 'instructor');
    try {
      const course = await createCourse(
        admin.request,
        baseURL,
        slug,
        lessonID,
        `Обговорення ${runNamespace}`,
      );
      await publishVideo(await admin.newPage(), course, lessonID, slug);
      const studentPage = await student.newPage();
      await studentPage.goto(`/learn/${slug}/${lessonID}`);
      await expect(studentPage.locator('video')).toBeVisible();
      const root = `K19 root ${runNamespace}`;
      await publishThroughUI(studentPage, root, true);

      const instructorPage = await instructor.newPage();
      await instructorPage.goto(`/learn/${slug}/${lessonID}`);
      const rootCard = await commentCard(instructorPage, root);
      await expect(rootCard).toBeVisible();
      await expect(rootCard.getByText('0:01')).toBeVisible();
      await expect(rootCard.getByRole('button', { name: /^(Go to|Перейти до) 0:01$/ })).toHaveCount(
        0,
      );
      await instructorPage.getByRole('button', { name: 'Відтворити' }).click();
      const timestamp = rootCard.getByRole('button', { name: /^(Go to|Перейти до) 0:01$/ });
      await timestamp.click();
      await expect
        .poll(() =>
          instructorPage
            .locator('video')
            .evaluate((element) =>
              element instanceof HTMLVideoElement ? element.currentTime : -1,
            ),
        )
        .toBeGreaterThanOrEqual(0.9);
      await rootCard.getByRole('button', { name: /Reply|Відповісти/ }).click();
      await rootCard
        .getByRole('textbox', { name: /Reply|Відповідь/ })
        .fill(`K19 reply ${runNamespace}`);
      await rootCard.getByRole('button', { name: /^(Send|Надіслати)$/ }).click();
      await expect(postedReply(instructorPage, root, `K19 reply ${runNamespace}`)).toBeVisible();
    } finally {
      await student.close();
      await instructor.close();
      await admin.close();
    }
  });

  test('K20 enforces author, course-owner, and admin moderation', async ({ browser, baseURL }) => {
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const lessonID = randomUUID();
    const slug = `${runNamespace}-moderation`;
    const admin = await openAs(browser, baseURL, 'admin');
    const student = await openAs(browser, baseURL, 'student');
    const instructor = await openAs(browser, baseURL, 'instructor');
    try {
      const course = await createCourse(
        admin.request,
        baseURL,
        slug,
        lessonID,
        `Модерація ${runNamespace}`,
      );
      await publishVideo(await admin.newPage(), course, lessonID, slug);
      const studentPage = await student.newPage();
      await studentPage.goto(`/learn/${slug}/${lessonID}`);
      const discussion = studentPage.getByRole('region', { name: /Discussion|Обговорення/ });
      const own = `K20 own ${runNamespace}`;
      await publishThroughUI(studentPage, own);
      const ownCard = await commentCard(studentPage, own);
      await ownCard.getByRole('button', { name: /Edit|Змінити/ }).click();
      const editForm = discussion.locator('.discussion-edit-form');
      await editForm
        .getByRole('textbox', { name: /Comment|Коментар/ })
        .fill(`K20 edited ${runNamespace}`);
      await editForm.getByRole('button', { name: /Save|Зберегти/ }).click();
      const editedCard = await commentCard(studentPage, `K20 edited ${runNamespace}`);
      await expect(editedCard).toBeVisible();
      await confirmCommentDeletion(editedCard);
      await expect(editedCard).toHaveCount(0);

      const root = `K20 owner target ${runNamespace}`;
      await publishThroughUI(studentPage, root);
      const instructorPage = await instructor.newPage();
      await instructorPage.goto(`/learn/${slug}/${lessonID}`);
      const rootCard = await commentCard(instructorPage, root);
      await rootCard.getByRole('button', { name: /Reply|Відповісти/ }).click();
      await rootCard
        .getByRole('textbox', { name: /Reply|Відповідь/ })
        .fill(`K20 owner reply ${runNamespace}`);
      await rootCard.getByRole('button', { name: /^(Send|Надіслати)$/ }).click();
      await expect(
        postedReply(instructorPage, root, `K20 owner reply ${runNamespace}`),
      ).toBeVisible();
      await confirmCommentDeletion(rootCard);
      await expect(instructorPage.getByText(/Comment removed|Коментар видалено/)).toBeVisible();
      await expect(rootCard.getByText(root)).toHaveCount(0);

      const adminRoot = `K20 admin target ${runNamespace}`;
      await publishThroughUI(instructorPage, adminRoot);
      const adminPage = await admin.newPage();
      await adminPage.goto(`/learn/${slug}/${lessonID}`);
      const adminCard = await commentCard(adminPage, adminRoot);
      await confirmCommentDeletion(adminCard);
      await expect(adminPage.getByText(adminRoot)).toHaveCount(0);
    } finally {
      await student.close();
      await instructor.close();
      await admin.close();
    }
  });

  test('K21 gives the same access denial and 403 for discussion', async ({ browser, baseURL }) => {
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const lessonID = randomUUID();
    const slug = `${runNamespace}-draft`;
    const admin = await openAs(browser, baseURL, 'admin');
    const student = await openAs(browser, baseURL, 'student');
    try {
      await createCourse(admin.request, baseURL, slug, lessonID, `Чернетка ${runNamespace}`);
      const studentPage = await student.newPage();
      await studentPage.goto(`/learn/${slug}`);
      await expect(
        studentPage.getByRole('heading', {
          name: /Немає доступу до курсу|Course access unavailable/,
        }),
      ).toBeVisible();
      const response = await student.request.get(`/api/v1/learn/lessons/${lessonID}/comments`);
      expect(response.status()).toBe(403);
      const errorBody = (await response.json()) as { error?: { code?: string } };
      expect(errorBody.error?.code).toBe('course_forbidden');
    } finally {
      await student.close();
      await admin.close();
    }
  });

  test('K22 keeps discussion keyboard accessible, sized, zoom-safe, and axe-clean', async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const lessonID = randomUUID();
    const slug = `${runNamespace}-a11y`;
    const admin = await openAs(browser, baseURL, 'admin');
    const student = await openAs(browser, baseURL, 'student');
    try {
      const course = await createCourse(
        admin.request,
        baseURL,
        slug,
        lessonID,
        `A11y ${runNamespace}`,
      );
      await publishVideo(await admin.newPage(), course, lessonID, slug);
      const page = await student.newPage();
      await page.route('**/api/v1/learn/lessons/*/comments*', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await route.continue();
      });
      await page.goto(`/learn/${slug}/${lessonID}`);
      const panel = page.getByRole('region', { name: /Discussion|Обговорення/ });
      await expect(panel.getByRole('status')).toBeVisible();
      await expect(panel).toBeVisible();
      const textBox = panel.locator('.discussion-compose').getByRole('textbox');
      const addMoment = panel.getByRole('button', { name: /^(Add moment|Додати момент) / });
      await expect(addMoment).toHaveCount(0);
      await page.getByRole('button', { name: /^(Play|Відтворити)$/ }).click();
      await expect(addMoment).toBeVisible();
      await textBox.focus();
      await textBox.press('Tab');
      await expect(
        panel.getByRole('button', {
          name: /^(Add moment|Додати момент) /,
        }),
      ).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(panel.locator('.discussion-moment')).toBeVisible();
      for (const button of await panel.getByRole('button').all()) {
        const box = await button.boundingBox();
        if (box === null) throw new Error('Discussion button is not rendered');
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      await page.addScriptTag({ content: axe.source });
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        const result = await page.evaluate(async () => {
          const region = document.querySelector('.discussion-panel');
          if (region === null) return { violations: ['discussion panel absent'] };
          const audit = await window.axe.run(region, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'],
          });
          return {
            violations: audit.violations.flatMap((item) =>
              item.nodes.map((node) => `${item.id} ${node.target.join(' ')}`),
            ),
          };
        });
        expect(result.violations, `${scheme} discussion axe`).toEqual([]);
      }
      const form = panel.locator('.discussion-compose');
      const measureField = () =>
        form.evaluate((node) => {
          const field = node.querySelector('textarea');
          if (field === null) throw new Error('Comment field is missing');
          const style = getComputedStyle(node);
          const inner =
            node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          return Math.abs(field.getBoundingClientRect().width - inner);
        });
      for (const width of [768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await measureField()).toBeLessThanOrEqual(1);
      }
      const startingHeight = (await textBox.boundingBox())?.height ?? 0;
      await textBox.fill(
        Array.from({ length: 8 }, () => 'A line in the discussion draft').join('\n'),
      );
      await expect
        .poll(async () => (await textBox.boundingBox())?.height ?? 0)
        .toBeGreaterThan(startingHeight);
      await textBox.clear();
      await expect(page.getByRole('heading', { name: /^(Your review|Ваш відгук)$/ })).toBeVisible();
      const sectionGap = await panel.evaluate((section) => {
        const parent = section.parentElement;
        const nextHeading = parent?.querySelector('#your-review-heading');
        if (parent == null || nextHeading == null) throw new Error('Review heading is missing');
        return {
          measured:
            nextHeading.getBoundingClientRect().top - section.getBoundingClientRect().bottom,
          token: parseFloat(getComputedStyle(parent).rowGap),
        };
      });
      expect(Math.abs(sectionGap.measured - sectionGap.token)).toBeLessThanOrEqual(1);
      await page.setViewportSize({ width: 320, height: 900 });
      await page.addStyleTag({ content: 'html { font-size: 200%; }' });
      expect(await measureField()).toBeLessThanOrEqual(1);
      for (const button of await form.getByRole('button').all()) {
        await expect(button).toBeVisible();
        const box = await button.boundingBox();
        if (box === null) throw new Error('Composer action is missing');
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(320);
      }
      expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      ).toBe(true);
    } finally {
      await student.close();
      await admin.close();
    }
  });

  test('LD-11/12 keeps cached threads and uses the correct retry after writes or a failed cursor', async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(90_000);
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const lessonID = randomUUID();
    const slug = `${runNamespace}-refresh`;
    const admin = await openAs(browser, baseURL, 'admin');
    const student = await openAs(browser, baseURL, 'student');
    const post = holdRequest();
    const refresh = holdRequest();
    const lastPost = holdRequest();
    try {
      const course = await createCourse(
        admin.request,
        baseURL,
        slug,
        lessonID,
        'Discussion refresh',
      );
      const published = await admin.request.post(`/api/v1/admin/courses/${course.id}/status`, {
        data: { expectedUpdatedAt: course.updatedAt, status: 'published' },
        headers: origin(baseURL),
      });
      expect(published.status(), await published.text()).toBe(200);
      const enrolled = await admin.request.post(`/api/v1/admin/courses/${course.id}/grants`, {
        data: { userId: studentID, reason: 'e2e discussion refresh fixture' },
        headers: origin(baseURL),
      });
      expect(enrolled.status(), await enrolled.text()).toBe(201);
      const page = await student.newPage();
      const makeComment = (body: string): DiscussionComment => ({
        id: randomUUID(),
        author: { displayName: 'Student' },
        body,
        positionMs: null,
        createdAt: '2026-09-28T10:00:00Z',
        editedAt: null,
        removed: false,
        canEdit: true,
        canRemove: true,
      });
      const root = makeComment('Cached root');
      const leaf = makeComment('Cached reply');
      const older = makeComment('Older comment');
      let activeRoot = root;
      let activeLeaf: DiscussionComment | null = leaf;
      let newRoot: DiscussionComment | null = null;
      let omitCreated = false;
      let failFirst = false;
      let failCursor = false;
      let writes = 0;
      let deletes = 0;
      let heldFirst: Promise<void> | undefined;
      let heldWrite: Promise<void> | undefined;
      const cursors: (string | null)[] = [];
      const unavailable = { status: 503, json: { error: { code: 'dependency_unavailable' } } };
      await page.route(
        new RegExp(`/api/v1/learn/lessons/${lessonID}/comments(?:\\?.*)?$`),
        async (route) => {
          if (route.request().method() === 'POST') {
            writes += 1;
            await heldWrite;
            const input = route.request().postDataJSON();
            const created = makeComment(String(input.body));
            if (!omitCreated) newRoot = created;
            await route.fulfill({ status: 201, json: created });
            return;
          }
          const cursor = new URL(route.request().url()).searchParams.get('cursor');
          cursors.push(cursor);
          if (cursor !== null) {
            if (failCursor) await route.fulfill(unavailable);
            else
              await route.fulfill({
                json: { threads: [{ root: older, replies: [] }], nextCursor: 'remaining-cursor' },
              });
            return;
          }
          await heldFirst;
          if (failFirst) {
            await route.fulfill(unavailable);
            return;
          }
          await route.fulfill({
            json: {
              threads: [
                ...(newRoot === null ? [] : [{ root: newRoot, replies: [] }]),
                { root: activeRoot, replies: activeLeaf === null ? [] : [activeLeaf] },
              ],
              nextCursor: newRoot === null ? 'original-cursor' : 'updated-cursor',
            },
          });
        },
      );
      await page.route('**/api/v1/learn/comments/*', async (route) => {
        if (route.request().method() === 'PATCH') {
          const input = route.request().postDataJSON();
          activeRoot = { ...root, body: String(input.body), editedAt: '2026-09-28T11:00:00Z' };
          await route.fulfill({ json: activeRoot });
          return;
        }
        deletes += 1;
        if (route.request().url().endsWith(leaf.id)) activeLeaf = null;
        else
          activeRoot = {
            ...activeRoot,
            body: null,
            removed: true,
            canEdit: false,
            canRemove: false,
          };
        await route.fulfill({ status: 204 });
      });
      await page.goto(`/learn/${slug}/${lessonID}`);
      const panel = page.getByRole('region', { name: /Discussion|Обговорення/ });
      const list = panel.getByRole('list', { name: /Discussion|Обговорення/ });
      const composer = panel.locator('.discussion-compose').getByRole('textbox');
      const publish = panel.getByRole('button', { name: /^(Publish|Опублікувати)$/ });
      const retry = panel.getByRole('button', { name: /^(Try again|Спробувати ще раз)$/ });
      const more = panel.getByRole('button', { name: /^(Show more|Показати ще)$/ });
      const warning = panel.locator('.discussion-warning');
      await expect(list.getByText('Cached root')).toBeVisible();

      heldWrite = post.promise;
      heldFirst = refresh.promise;
      await composer.fill('A new thread');
      await composer.press('Enter');
      expect(writes).toBe(0);
      await composer.fill('A new thread');
      await publish.click();
      await expect(composer).not.toBeEditable();
      await expect(publish).toBeFocused();
      await page.keyboard.press('Enter');
      expect(writes).toBe(1);
      post.release();
      await expect.poll(() => cursors.length).toBe(2);
      await expect(more).toBeDisabled();
      await more.press('Enter');
      expect(cursors).toEqual([null, null]);
      refresh.release();
      await expect(commentCard(page, 'A new thread')).toBeFocused();

      failFirst = true;
      await composer.fill('Published before a failed refresh');
      await publish.click();
      await expect(warning).toBeFocused();
      await expect(list.getByText('Cached root')).toBeVisible();
      await expect(more).toBeDisabled();
      const beforeBlockedPage = cursors.length;
      await more.press('Enter');
      expect(cursors).toHaveLength(beforeBlockedPage);
      failFirst = false;
      await retry.click();
      await expect(commentCard(page, 'Published before a failed refresh')).toBeFocused();

      failCursor = true;
      await more.click();
      await expect(warning).toBeVisible();
      await expect(list.getByText('Cached root')).toBeVisible();
      failCursor = false;
      await retry.click();
      await expect(list.getByText('Older comment')).toBeVisible();
      expect(cursors.slice(-2)).toEqual(['updated-cursor', 'updated-cursor']);

      const target = list.locator(`article[data-comment-id="${root.id}"]`);
      await target.getByRole('button', { name: /^(Reply|Відповісти)$/ }).click();
      const reply = target.getByRole('textbox', { name: /^(Reply|Відповідь)$/ });
      await reply.fill('Keep this reply');
      await target.getByRole('button', { name: /^(Edit|Змінити)$/ }).click();
      await target.locator('.discussion-edit-form').getByRole('textbox').fill('Edited root');
      failFirst = true;
      await target.getByRole('button', { name: /^(Save|Зберегти)$/ }).click();
      await expect(warning).toBeFocused();
      await expect(list.getByText('Edited root')).toBeVisible();
      await expect(commentCard(page, 'Edited root').getByRole('textbox')).toHaveValue(
        'Keep this reply',
      );
      failFirst = false;
      await retry.click();
      await expect(
        commentCard(page, 'Edited root').getByRole('button', { name: /^(Edit|Змінити)$/ }),
      ).toBeFocused();

      // Delete the root while it still has a reply. A failed refresh leaves the cached list and
      // the immediate overlay, then a GET-only retry shows the server tombstone.
      await expect(more).toBeEnabled();
      failFirst = true;
      await confirmCommentDeletion(commentCard(page, 'Edited root'));
      const tombstone = panel
        .locator('article')
        .filter({ hasText: /Comment removed|Коментар видалено/ })
        .first();
      await expect(warning).toBeFocused();
      await expect(tombstone).toBeVisible();
      await expect(tombstone.getByRole('button')).toHaveCount(0);
      await expect(list.getByText('Cached reply')).toBeVisible();
      await expect(more).toBeDisabled();
      const beforeRootPage = cursors.length;
      await more.press('Enter');
      expect(cursors).toHaveLength(beforeRootPage);
      failFirst = false;
      await retry.click();
      await expect(tombstone).toBeFocused();
      await expect(more).toBeEnabled();
      expect(deletes).toBe(1);

      // A deleted leaf disappears when the refreshed result is committed.
      failFirst = true;
      const replyCard = commentCard(page, 'Cached reply');
      await confirmCommentDeletion(replyCard);
      await expect(warning).toBeFocused();
      await expect(panel.getByText(/Comment removed|Коментар видалено/)).toHaveCount(2);
      await expect(more).toBeDisabled();
      const beforeLeafPage = cursors.length;
      await more.press('Enter');
      expect(cursors).toHaveLength(beforeLeafPage);
      failFirst = false;
      await retry.click();
      await expect(panel.getByText(/Comment removed|Коментар видалено/)).toHaveCount(1);
      await expect(commentCard(page, 'Older comment')).toBeFocused();
      await expect(more).toBeEnabled();
      expect(deletes).toBe(2);

      // A server-confirmed new root removed before the list read falls back to the heading.
      omitCreated = true;
      await composer.fill('Removed before refresh');
      await publish.click();
      await expect(panel.getByRole('heading', { name: /Discussion|Обговорення/ })).toBeFocused();

      // Leaving the discussion during a write preserves the viewer's new focus.
      omitCreated = false;
      heldWrite = lastPost.promise;
      await composer.fill('Published without moving focus');
      await publish.click();
      await expect(composer).not.toBeEditable();
      await page.keyboard.press('Shift+Tab');
      // Move out by keyboard, through the composer field and any preceding lesson section.
      for (let i = 0; i < 8 && (await panel.locator(':focus').count()); i += 1)
        await page.keyboard.press('Shift+Tab');
      const outsideFocus = page.locator(':focus');
      await expect(outsideFocus).toHaveCount(1);
      const outside = await outsideFocus.elementHandle();
      lastPost.release();
      await expect(list.getByText('Published without moving focus')).toBeVisible();
      expect(await outside?.evaluate((node) => node === document.activeElement)).toBe(true);
    } finally {
      post.release();
      refresh.release();
      lastPost.release();
      await student.close();
      await admin.close();
    }
  });

  // SA07/M4 — a busy action button must keep focus, not drop it to <body>. The panel uses
  // isPending (aria-disabled), never isDisabled (native disabled) for the in-flight state; a
  // native disabled would move focus to the document body mid-request. jsdom hides this, so it
  // needs a real browser. The comments POST is delayed so the busy state is observable.
  test('K23 a busy publish button keeps focus instead of dropping to <body> (SA07/M4)', async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(300_000);
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const lessonID = randomUUID();
    const slug = `${runNamespace}-focus`;
    const admin = await openAs(browser, baseURL, 'admin');
    const student = await openAs(browser, baseURL, 'student');
    try {
      const course = await createCourse(
        admin.request,
        baseURL,
        slug,
        lessonID,
        `Фокус ${runNamespace}`,
      );
      await publishVideo(await admin.newPage(), course, lessonID, slug);
      const studentPage = await student.newPage();
      await studentPage.route('**/api/v1/learn/lessons/*/comments', async (route) => {
        if (route.request().method() === 'POST') {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
        await route.continue();
      });
      await studentPage.goto(`/learn/${slug}/${lessonID}`);
      await expect(studentPage.locator('video')).toBeVisible();
      const panel = studentPage.getByRole('region', { name: /Discussion|Обговорення/ });
      const composer = panel.locator('.discussion-compose').getByRole('textbox');
      await composer.fill(`K23 focus ${runNamespace}`);
      const publish = panel.getByRole('button', { name: /Publish|Опублікувати/ });
      await publish.focus();
      await expect(publish).toBeFocused();
      await publish.click();
      // While the delayed request is in flight the button is busy (isPending). It must still hold
      // focus — the regression would already have moved focus to <body> by now.
      await expect(publish).toBeFocused();
      await expect(studentPage.locator('body')).not.toBeFocused();
      // After the request settles the comment lands and focus was never lost to the body.
      const card = commentCard(studentPage, `K23 focus ${runNamespace}`);
      await expect(card).toBeVisible();
      await expect(card).toBeFocused();
    } finally {
      await student.close();
      await admin.close();
    }
  });
});
