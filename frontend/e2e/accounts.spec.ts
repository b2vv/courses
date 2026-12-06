import { execFile } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import axe from 'axe-core';
import type { AdminCourseTree } from '../src/adapters/api/generated/models';
import { authStatePath, trackPageRequests } from './auth';
import { contractField } from './contract';
import { deleteE2ECourse } from './course-cleanup';

declare global {
  interface Window {
    axe: typeof axe;
  }
}

const execute = promisify(execFile);
const runNamespace = `e2e-accounts-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
// Module state is local to this Playwright worker, including when a failed test stops it.
const cleanupCourseIDs = new Set<string>();
const initialEmail = `${runNamespace}@example.test`;
const changedEmail = `${runNamespace}-changed@example.test`;
const password = 'Accounts e2e password 1';
const resetPassword = 'Accounts e2e password 2';
const changedPassword = 'Accounts e2e password 3';
const instructorID = '40000000-0000-4000-8000-000000000002';
let course: { id: string; updatedAt: string; slug: string; lessonId: string } | undefined;

test.describe.configure({ mode: 'serial', timeout: 120_000 });

let finishRequestTracking = () => Promise.resolve();

test.beforeEach(({ page }) => {
  finishRequestTracking = trackPageRequests(page);
});

test.afterEach(async () => {
  await finishRequestTracking();
});

function origin(baseURL: string) {
  return { Origin: new URL(baseURL).origin };
}

function token(payload: object) {
  const id = contractField<AdminCourseTree>(payload, 'id');
  const updatedAt = contractField<AdminCourseTree>(payload, 'updatedAt');
  if (typeof id !== 'string' || typeof updatedAt !== 'string')
    throw new Error('admin course response must carry id and updatedAt');
  return { id, updatedAt };
}

async function openAs(browser: Browser, baseURL: string, role: 'admin') {
  return browser.newContext({ baseURL, storageState: authStatePath(role) });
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

async function createCourse(admin: APIRequestContext, baseURL: string) {
  const slug = `${runNamespace}-verification-gate`;
  const draft = {
    slug,
    title: `Accounts verification gate ${runNamespace}`,
    summary: 'Run-scoped account self-service fixture.',
    description: 'A course visible before email verification.',
    instructorId: instructorID,
  };
  const created = await admin.post('/api/v1/admin/courses', {
    data: draft,
    headers: origin(baseURL),
  });
  expect(created.status(), await created.text()).toBe(201);
  const body: unknown = await created.json();
  if (typeof body !== 'object' || body === null || !('id' in body) || typeof body.id !== 'string')
    throw new Error('Course response must carry id');
  cleanupCourseIDs.add(body.id);
  const initial = token(body);
  const lessonId = randomUUID();
  const saved = await admin.put(`/api/v1/admin/courses/${initial.id}`, {
    data: {
      expectedUpdatedAt: initial.updatedAt,
      course: draft,
      modules: [
        {
          id: randomUUID(),
          title: 'Account fixture',
          lessons: [{ id: lessonId, title: 'Visible lesson' }],
        },
      ],
    },
    headers: origin(baseURL),
  });
  expect(saved.status(), await saved.text()).toBe(200);
  const prepared = token((await saved.json()) as object);
  const published = await admin.post(`/api/v1/admin/courses/${prepared.id}/status`, {
    data: { expectedUpdatedAt: prepared.updatedAt, status: 'published' },
    headers: origin(baseURL),
  });
  expect(published.status(), await published.text()).toBe(200);
  return { ...token((await published.json()) as object), slug, lessonId };
}

function messageRecipients(message: unknown) {
  return JSON.stringify(message).toLowerCase();
}

function mailpitMessages(payload: unknown): unknown[] {
  if (typeof payload !== 'object' || payload === null || !('messages' in payload))
    throw new Error('Mailpit messages response has no messages array');
  const messages = payload.messages;
  if (!Array.isArray(messages)) throw new Error('Mailpit messages is not an array');
  return messages;
}

function messageID(message: unknown) {
  if (
    typeof message !== 'object' ||
    message === null ||
    !('ID' in message) ||
    typeof message.ID !== 'string'
  )
    throw new Error('Mailpit message has no ID');
  return message.ID;
}

async function messagesFor(email: string) {
  const list = await fetch('http://localhost:8025/api/v1/messages');
  if (!list.ok) throw new Error(`Mailpit list failed: ${list.status}`);
  return mailpitMessages(await list.json()).filter((item) =>
    messageRecipients(item).includes(email.toLowerCase()),
  );
}

function mailBody(payload: unknown) {
  if (typeof payload !== 'object' || payload === null)
    throw new Error('Mailpit message detail is not an object');
  const text = 'Text' in payload ? payload.Text : undefined;
  const html = 'HTML' in payload ? payload.HTML : undefined;
  const body = [text, html].filter((value): value is string => typeof value === 'string');
  if (body.length === 0) throw new Error('Mailpit message detail has no text or HTML body');
  return body.join('\n').replaceAll('&amp;', '&');
}

/** The first link with `pathname` in a message not in `skip`, with that message's id. */
async function readMailLink(
  email: string,
  pathname: string,
  skip: ReadonlySet<string> = new Set(),
) {
  let result = { id: '', link: '' };
  await expect
    .poll(
      async () => {
        const messages = await messagesFor(email);
        for (const message of messages) {
          const id = messageID(message);
          if (skip.has(id)) continue;
          const detail = await fetch(`http://localhost:8025/api/v1/message/${id}`);
          if (!detail.ok) throw new Error(`Mailpit detail failed: ${detail.status}`);
          const text = mailBody(await detail.json());
          const link = text.match(/https?:\/\/[^"'\s<>]+/g)?.find((candidate) => {
            try {
              return new URL(candidate).pathname === pathname;
            } catch {
              return false;
            }
          });
          if (link !== undefined) {
            result = { id, link };
            return true;
          }
        }
        return false;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  return result;
}

async function axeClean(page: Page) {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const audit = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] });
    return audit.violations.map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
    );
  });
  expect(violations).toEqual([]);
}

async function login(page: Page, email: string, value: string, rememberMe = false) {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Електронна пошта' }).fill(email);
  await page.getByLabel('Пароль').fill(value);
  // The checkbox input is visually hidden (sr-only); click its label, as a user does, rather than
  // the clipped input, which the label would intercept.
  if (rememberMe) await page.getByText('Запам’ятати мене').click();
  await page.getByRole('button', { name: 'Увійти' }).click();
  await expect(page.getByText('Accounts E2E', { exact: true })).toBeVisible();
}

function decodeBase32(value: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let buffer = 0;
  const bytes: number[] = [];
  for (const character of value.replaceAll('=', '').toUpperCase()) {
    const digit = alphabet.indexOf(character);
    if (digit === -1) throw new Error('TOTP secret is not base32');
    buffer = (buffer << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

// RFC 6238's SHA-1 / 30-second / six-digit profile, matching the server.
function totp(secret: string, now = Date.now()) {
  const counter = BigInt(Math.floor(now / 30_000));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac('sha1', decodeBase32(secret)).update(message).digest();
  const lastByte = digest[digest.length - 1];
  if (lastByte === undefined) throw new Error('TOTP digest is empty');
  const offset = lastByte & 0x0f;
  const byteAt = (index: number) => {
    const byte = digest[index];
    if (byte === undefined) throw new Error('TOTP digest is too short');
    return byte;
  };
  const value =
    ((byteAt(offset) & 0x7f) << 24) |
    (byteAt(offset + 1) << 16) |
    (byteAt(offset + 2) << 8) |
    byteAt(offset + 3);
  return (value % 1_000_000).toString().padStart(6, '0');
}

async function startTwoFactorLogin(page: Page) {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Електронна пошта' }).fill(changedEmail);
  await page.getByLabel('Пароль').fill(changedPassword);
  await page.getByRole('button', { name: 'Увійти' }).click();
  await expect(page.getByRole('heading', { name: 'Підтвердіть вхід' })).toBeVisible();
}

test('Acc01–Acc08 register, gate unverified playback and mutation, verify, reset, and change account credentials', async ({
  page,
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('Playwright baseURL is required');
  const admin = await openAs(browser, baseURL, 'admin');
  try {
    course = await createCourse(admin.request, baseURL);
  } finally {
    await admin.close();
  }

  await page.goto('/register');
  await page.getByRole('textbox', { name: 'Ім’я' }).fill('Accounts E2E');
  await page.getByRole('textbox', { name: 'Електронна пошта' }).fill(initialEmail);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Зареєструватися' }).click();
  await expect(page.getByText('Accounts E2E')).toBeVisible();
  await expect(page.getByLabel('Підтвердження пошти')).toBeVisible();
  await expect.poll(async () => (await messagesFor(initialEmail)).length).toBe(1);
  const firstVerify = await readMailLink(initialEmail, '/verify-email');

  await page.goto(`/courses/${course.slug}`);
  await expect(page.getByText('A course visible before email verification.')).toBeVisible();
  await page
    .getByRole('complementary', { name: 'Підтвердження пошти' })
    .getByRole('button', { name: 'Закрити', exact: true })
    .click();
  const enrollment = page
    .getByRole('main')
    .getByRole('complementary')
    .filter({
      has: page.getByRole('button', { name: 'Записатися' }),
    });
  await enrollment.getByRole('button', { name: 'Записатися' }).click();
  const verificationLink = enrollment.getByRole('alert').getByRole('link');
  await expect(verificationLink).toHaveAttribute('href', '/verify-email');
  await verificationLink.click();
  await expect(page).toHaveURL(/\/verify-email$/);
  const verificationPage = page.getByRole('main');
  const resend = verificationPage.getByRole('button', { name: 'Надіслати лист знову' });
  await expect(resend).toBeVisible();
  await expect(resend).toBeEnabled();
  await expect(verificationPage.getByRole('textbox', { name: 'Електронна пошта' })).toHaveCount(0);
  await page.goto(`/learn/${course.slug}/${course.lessonId}`);
  await expect(
    page.getByRole('heading', { name: 'Підтвердіть пошту, щоб дивитися' }),
  ).toBeVisible();
  const denied = await page.request.post(`/api/v1/learn/courses/${course.id}/purchase`, {
    headers: { ...origin(baseURL), 'Idempotency-Key': randomUUID() },
  });
  expect(denied.status()).toBe(403);
  expect(await denied.json()).toMatchObject({ error: { code: 'email_not_verified' } });

  // ACCT-3: a stored session cookie the server no longer knows. A guest form resend answers
  // «Сеанс завершився…» with a sign-in link; so does the banner while the client still caches the
  // signed-in viewer, and its «Увійти» does a full load that shows the sign-in form.
  const sessionCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'courseforge_session',
  );
  if (sessionCookie === undefined) throw new Error('Registration did not set a session cookie');
  const staleCookie = { ...sessionCookie, value: `stale-${randomUUID()}` };
  const staleGuest = await browser.newContext({ baseURL });
  try {
    await staleGuest.addCookies([staleCookie]);
    const stalePage = await staleGuest.newPage();
    await stalePage.goto('/verify-email');
    const staleMain = stalePage.getByRole('main');
    await staleMain.getByRole('textbox', { name: 'Електронна пошта' }).fill(initialEmail);
    await staleMain.getByRole('button', { name: 'Надіслати лист знову' }).click();
    await expect(staleMain.getByRole('alert')).toContainText('Сеанс завершився.');
    await expect(staleMain.getByRole('alert').getByRole('link', { name: 'Увійти' })).toBeVisible();
  } finally {
    await staleGuest.close();
  }
  const cachedViewer = await browser.newContext({
    baseURL,
    storageState: await page.context().storageState(),
  });
  try {
    const cachedPage = await cachedViewer.newPage();
    await cachedPage.goto('/courses');
    const banner = cachedPage.getByRole('complementary', { name: 'Підтвердження пошти' });
    await expect(banner).toBeVisible();
    await cachedViewer.addCookies([staleCookie]);
    const refused = cachedPage.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/auth/resend-verification') &&
        response.request().method() === 'POST',
    );
    await banner.getByRole('button', { name: 'Надіслати лист знову' }).click();
    const refusal = await refused;
    expect(refusal.status()).toBe(401);
    expect(await refusal.json()).toMatchObject({ error: { code: 'authentication_required' } });
    await banner.getByRole('link', { name: 'Увійти' }).click();
    await expect(cachedPage.getByLabel('Пароль')).toBeVisible();
  } finally {
    await cachedViewer.close();
  }

  // «Лист і посилання»: a guest asks for a new letter; the first link is then spent (410), the new
  // one verifies the signed-in viewer, and the first one again says the address is verified.
  const guest = await browser.newContext({ baseURL });
  let secondVerify: { id: string; link: string };
  try {
    const guestPage = await guest.newPage();
    await guestPage.goto('/verify-email');
    const guestMain = guestPage.getByRole('main');
    await guestMain.getByRole('textbox', { name: 'Електронна пошта' }).fill(initialEmail);
    await guestMain.getByRole('button', { name: 'Надіслати лист знову' }).click();
    await expect(guestMain.getByText(/Запит прийнято\./)).toBeVisible();
    secondVerify = await readMailLink(initialEmail, '/verify-email', new Set([firstVerify.id]));
    const spent = guestPage.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/auth/verify-email') &&
        response.request().method() === 'POST',
    );
    await guestPage.goto(firstVerify.link);
    const spentAnswer = await spent;
    expect(spentAnswer.status()).toBe(410);
    expect(await spentAnswer.json()).toMatchObject({ error: { code: 'token_used' } });
    await expect(
      guestMain.getByRole('heading', { level: 1, name: 'Посилання не працює' }),
    ).toBeVisible();
  } finally {
    await guest.close();
  }

  await page.goto(secondVerify.link);
  await expect(page.getByRole('heading', { name: 'Пошту підтверджено' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'До навчання' })).toBeVisible();
  await page.goto(firstVerify.link);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Пошту вже підтверджено' }),
  ).toBeVisible();
  await page.goto('/');
  await expect(page.getByLabel('Підтвердження пошти')).toHaveCount(0);
  await page.goto(`/learn/${course.slug}/${course.lessonId}`);
  await expect(page.getByRole('heading', { name: 'Підтвердіть пошту, щоб дивитися' })).toHaveCount(
    0,
  );

  await page.goto('/password/forgot');
  await page.getByRole('textbox', { name: 'Електронна пошта' }).fill(initialEmail);
  await page.getByRole('button', { name: 'Надіслати посилання' }).click();
  await expect(page.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();
  const resetSession = await browser.newContext({
    storageState: await page.context().storageState(),
  });
  const { link: resetLink } = await readMailLink(initialEmail, '/password/reset');
  await page.goto(resetLink);
  await page.getByLabel('Новий пароль').fill(resetPassword);
  await page.getByRole('button', { name: 'Зберегти пароль' }).click();
  // Reset deletes every session server-side, but this browser did it while still carrying its old
  // signed-in identity in the client cache; a real user resets while logged out. Reload so the client
  // re-reads /me (now 401) and lands on the anonymous login page that carries the notice.
  await page.waitForURL(/\/login/);
  await page.reload();
  await expect(page.getByText('Пароль оновлено')).toBeVisible();
  try {
    expect((await resetSession.request.get('/api/v1/auth/me')).status()).toBe(401);
  } finally {
    await resetSession.close();
  }
  await login(page, initialEmail, resetPassword);

  // A distinct second session (its own login, not a clone of page's cookie) so change-password keeps
  // the current one and deletes this one; cloning page's storageState would share the current session.
  const otherPasswordSession = await browser.newContext();
  try {
    const otherPasswordPage = await otherPasswordSession.newPage();
    const finishOtherTracking = trackPageRequests(otherPasswordPage);
    try {
      await login(otherPasswordPage, initialEmail, resetPassword);
    } finally {
      await finishOtherTracking();
    }
    await page.goto('/settings/account');
    const passwordForm = page.getByRole('heading', { name: 'Змінити пароль' }).locator('..');
    await passwordForm.getByLabel('Поточний пароль').fill(resetPassword);
    await passwordForm.getByLabel('Новий пароль').fill(changedPassword);
    await passwordForm.getByRole('button', { name: 'Змінити пароль' }).click();
    await expect(passwordForm.getByText('Пароль змінено')).toBeVisible();
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(200);
    expect((await otherPasswordSession.request.get('/api/v1/auth/me')).status()).toBe(401);
  } finally {
    await otherPasswordSession.close();
  }

  const emailForm = page.getByRole('heading', { name: 'Змінити електронну пошту' }).locator('..');
  await emailForm.getByRole('textbox', { name: 'Нова електронна пошта' }).fill(changedEmail);
  await emailForm.getByRole('button', { name: 'Змінити пошту' }).click();
  await expect(emailForm.getByText(/Підтвердіть зміну за посиланням у листі/)).toBeVisible();
  await expect(emailForm.getByRole('textbox', { name: 'Нова електронна пошта' })).toHaveValue('');
  const { link: changeLink } = await readMailLink(changedEmail, '/email/change/confirm');
  expect(
    await page.request.get('/api/v1/auth/me').then((response) => response.json()),
  ).toMatchObject({
    email: initialEmail,
  });
  await page.goto(changeLink);
  await expect(page.getByRole('heading', { name: 'Пошту змінено' })).toBeVisible();
  expect(
    await page.request.get('/api/v1/auth/me').then((response) => response.json()),
  ).toMatchObject({
    email: changedEmail,
    emailVerified: true,
  });
  // ACCT-6: the spent link again → E4 → settings show the new address.
  await page.goto(changeLink);
  await expect(page.getByRole('heading', { level: 1, name: 'Посилання не працює' })).toBeVisible();
  await page.getByRole('link', { name: 'Перейти до налаштувань акаунта' }).click();
  await expect(page.getByText(`Поточна пошта: ${changedEmail}`)).toBeVisible();

  await page.request.post('/api/v1/auth/logout', { headers: origin(baseURL) });
  await login(page, changedEmail, changedPassword);
});

test('Acc10, Acc16, and Acc19 cover duplicate signup, cookie lifetimes, and axe', async ({
  page,
  context,
}) => {
  await page.goto('/register');
  await page.getByRole('textbox', { name: 'Ім’я' }).fill('Duplicate');
  await page.getByRole('textbox', { name: 'Електронна пошта' }).fill(changedEmail);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Зареєструватися' }).click();
  await expect(page.getByRole('alert')).toContainText('Ця пошта вже зареєстрована.');

  for (const pathname of ['/register', '/verify-email', '/password/forgot', '/password/reset']) {
    await page.goto(pathname);
    await axeClean(page);
  }

  await login(page, changedEmail, changedPassword);
  const ordinary = (await context.cookies()).find(
    (cookie) => cookie.name === 'courseforge_session',
  );
  expect(ordinary?.expires).toBeGreaterThan(Date.now() / 1000 + 11 * 60 * 60);
  expect(ordinary?.expires).toBeLessThan(Date.now() / 1000 + 13 * 60 * 60);
  await page.goto('/settings/account');
  await axeClean(page);
  await page.request.post('/api/v1/auth/logout', {
    headers: { Origin: new URL(page.url()).origin },
  });
  await login(page, changedEmail, changedPassword, true);
  const remembered = (await context.cookies()).find(
    (cookie) => cookie.name === 'courseforge_session',
  );
  expect(remembered?.expires).toBeGreaterThan(Date.now() / 1000 + 71 * 60 * 60);
  expect(remembered?.expires).toBeLessThan(Date.now() / 1000 + 73 * 60 * 60);
});

test('Acc26–Acc29 and Acc31 cover TOTP enrollment, recovery, disable, regeneration, and axe', async ({
  page,
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('Playwright baseURL is required');
  // The server now consumes each TOTP step: a code is accepted only once, and only when its
  // 30-second step is strictly greater than the last one accepted for the account (SA13-B / I-F5).
  // This scenario drives several real 2FA actions within seconds; freshTotp waits just long enough
  // for the wall clock to enter a step the account has not consumed and returns that step's code, so
  // each successful proof lands on its own step. Only successful TOTP proofs advance the server's
  // counter — a failed proof and a recovery-code login do not — so only those are tracked here. The
  // waiting can add up to ~30s per proof, so this test gets a wider budget than the file default.
  test.setTimeout(240_000);
  const totpPeriodMs = 30_000;
  let consumedTotpStep = -1;
  const freshTotp = async (secret: string): Promise<string> => {
    let step = Math.floor(Date.now() / totpPeriodMs);
    if (step <= consumedTotpStep) {
      // Land ~0.5s inside the next unused step, clear of its boundary, so the server — reading the
      // same host clock — matches the code at the step we computed rather than an adjacent one.
      const nextStepStart = (consumedTotpStep + 1) * totpPeriodMs;
      await new Promise((resolve) => setTimeout(resolve, nextStepStart - Date.now() + 500));
      step = Math.floor(Date.now() / totpPeriodMs);
    }
    consumedTotpStep = step;
    return totp(secret, step * totpPeriodMs);
  };
  await login(page, changedEmail, changedPassword);
  const me = await page.request.get('/api/v1/auth/me');
  expect(me.status()).toBe(200);
  const user = await me.json();
  if (typeof user !== 'object' || user === null || !('id' in user) || typeof user.id !== 'string')
    throw new Error('authenticated user response must carry an id');
  const userID = user.id;

  await page.goto('/settings/account');
  const twoFactor = page.getByRole('heading', { name: 'Двофакторна автентифікація' }).locator('..');
  await twoFactor.getByRole('button', { name: 'Увімкнути 2FA' }).click();
  await expect(twoFactor.getByLabel('QR-код для двофакторної автентифікації')).toBeVisible();
  await expect(twoFactor.getByText(/^Відскануйте цей QR-код/)).toBeFocused();
  const secret = await twoFactor.getByLabel('Секрет для ручного налаштування').inputValue();
  await expect(twoFactor.getByLabel('Секрет для ручного налаштування')).toHaveValue(secret);
  await axeClean(page);
  await twoFactor.getByLabel('Код автентифікатора або резервний код').fill(await freshTotp(secret));
  await twoFactor.getByRole('button', { name: 'Підтвердити 2FA' }).click();
  const recoveryList = twoFactor.getByRole('list', {
    name: 'Збережіть ці резервні коди: вдруге їх не буде показано.',
  });
  await expect(recoveryList).toHaveCount(1);
  await expect(twoFactor.getByText('2FA увімкнено.')).toBeFocused();
  const recoveryCodes = await recoveryList.locator('code').allTextContents();
  expect(recoveryCodes).toHaveLength(10);
  await twoFactor.getByRole('button', { name: 'Готово' }).click();
  await expect(recoveryList).toHaveCount(0);
  await expect(twoFactor.getByText('2FA увімкнено.')).toBeFocused();
  const [usedRecoveryCode, staleRecoveryCode] = recoveryCodes;
  if (usedRecoveryCode === undefined || staleRecoveryCode === undefined)
    throw new Error('2FA enrollment did not return recovery codes');
  await page.reload();
  await expect(recoveryList).toHaveCount(0);
  await expect(twoFactor.getByText('2FA увімкнено.')).toBeVisible();

  await page.request.post('/api/v1/auth/logout', { headers: origin(baseURL) });
  await startTwoFactorLogin(page);
  await axeClean(page);
  await page.getByLabel('Шестизначний код').fill('000000');
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  await expect(page.getByRole('alert')).toContainText('Код автентифікатора неправильний.');
  // A failed proof consumes the one-time pending challenge, so begin a fresh login.
  await startTwoFactorLogin(page);
  await page.getByLabel('Шестизначний код').fill(await freshTotp(secret));
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  await expect(page.getByText('Accounts E2E', { exact: true })).toBeVisible();

  await page.request.post('/api/v1/auth/logout', { headers: origin(baseURL) });
  await startTwoFactorLogin(page);
  await page.getByRole('button', { name: 'Ввести резервний код' }).click();
  await page.getByLabel('Резервний код').fill(usedRecoveryCode);
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  await expect(page.getByText('Accounts E2E', { exact: true })).toBeVisible();

  await page.request.post('/api/v1/auth/logout', { headers: origin(baseURL) });
  await startTwoFactorLogin(page);
  await page.getByRole('button', { name: 'Ввести резервний код' }).click();
  await page.getByLabel('Резервний код').fill(usedRecoveryCode);
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  await expect(page.getByRole('alert')).toContainText('Резервний код неправильний.');
  await startTwoFactorLogin(page);
  await page.getByLabel('Шестизначний код').fill(await freshTotp(secret));
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  await expect(page.getByText('Accounts E2E', { exact: true })).toBeVisible();

  await page.goto('/settings/account');
  const codesForm = twoFactor.getByRole('form', { name: 'Резервні коди' });
  await codesForm.getByLabel('Код автентифікатора або резервний код').fill(await freshTotp(secret));
  await codesForm.getByRole('button', { name: 'Отримати нові резервні коди' }).click();
  await expect(recoveryList).toHaveCount(1);
  await expect(twoFactor.getByText('Нові резервні коди')).toBeFocused();
  await page.request.post('/api/v1/auth/logout', { headers: origin(baseURL) });
  await startTwoFactorLogin(page);
  await page.getByRole('button', { name: 'Ввести резервний код' }).click();
  await page.getByLabel('Резервний код').fill(staleRecoveryCode);
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  await expect(page.getByRole('alert')).toContainText('Резервний код неправильний.');
  await startTwoFactorLogin(page);
  await page.getByLabel('Шестизначний код').fill(await freshTotp(secret));
  await page.getByRole('button', { name: 'Підтвердити вхід' }).click();
  // Wait for the sign-in to land: navigating away aborts the in-flight 2fa/complete request
  // (nginx 499, API 503) and the settings page then never shows (design-pass S1 gate, 2026-11-21).
  await expect(page.getByText('Accounts E2E', { exact: true })).toBeVisible();

  await page.goto('/settings/account');
  const disableForm = twoFactor.getByRole('form', { name: 'Вимкнути 2FA' });
  await disableForm.getByLabel('Поточний пароль').fill(changedPassword);
  await disableForm
    .getByLabel('Код автентифікатора або резервний код')
    .fill(await freshTotp(secret));
  await disableForm.getByRole('button', { name: 'Вимкнути 2FA' }).click();
  await expect(twoFactor.getByText('Захист 2FA ще не ввімкнено.')).toBeVisible();
  await expect(twoFactor.getByText('Захист 2FA ще не ввімкнено.')).toBeFocused();

  // Disabling resets the server's consumed-step counter to 0 (DisableUserTotp), and re-enrolment
  // below mints a fresh secret, so the next proof need only clear 0. Drop the local high-water mark
  // to mirror that and avoid a needless wait for a step the old secret already consumed.
  consumedTotpStep = -1;
  await twoFactor.getByRole('button', { name: 'Увімкнути 2FA' }).click();
  const adminResetSecret = await twoFactor
    .getByLabel('Секрет для ручного налаштування')
    .inputValue();
  // A wrong code by Enter keeps focus on the button (jsdom does not see a `disabled` focus loss).
  // A code that is none of the secret's codes in the steps around now, so it is surely wrong.
  const nearStep = Math.floor(Date.now() / totpPeriodMs);
  const nearCodes = [-2, -1, 0, 1, 2].map((offset) =>
    totp(adminResetSecret, (nearStep + offset) * totpPeriodMs),
  );
  const wrongCode = ['000000', '111111', '222222', '333333', '444444', '555555'].find(
    (candidate) => !nearCodes.includes(candidate),
  );
  if (wrongCode === undefined) throw new Error('No wrong TOTP code could be chosen');
  await twoFactor.getByLabel('Код автентифікатора або резервний код').fill(wrongCode);
  const confirmButton = twoFactor.getByRole('button', { name: 'Підтвердити 2FA' });
  await confirmButton.focus();
  await page.keyboard.press('Enter');
  await expect(twoFactor.getByRole('alert')).toBeVisible();
  await expect(confirmButton).toBeFocused();
  await twoFactor
    .getByLabel('Код автентифікатора або резервний код')
    .fill(await freshTotp(adminResetSecret));
  await twoFactor.getByRole('button', { name: 'Підтвердити 2FA' }).click();
  await expect(recoveryList).toBeVisible();
  const admin = await openAs(browser, baseURL, 'admin');
  try {
    const disabled = await admin.request.post(`/api/v1/admin/users/${userID}/2fa/disable`, {
      headers: origin(baseURL),
    });
    expect(disabled.status(), await disabled.text()).toBe(204);
  } finally {
    await admin.close();
  }
  await page.reload();
  await expect(twoFactor.getByText('Захист 2FA ще не ввімкнено.')).toBeVisible();
  await page.request.post('/api/v1/auth/logout', { headers: origin(baseURL) });
  await login(page, changedEmail, changedPassword);
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  const results = await Promise.allSettled([...cleanupCourseIDs].map(deleteE2ECourse));
  results.push(
    ...(await Promise.allSettled([
      sql(`DELETE FROM users WHERE email LIKE '${runNamespace.replaceAll("'", "''")}%'`),
    ])),
  );
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (failures.length > 0) throw new AggregateError(failures, 'Course cleanup failed');
});
