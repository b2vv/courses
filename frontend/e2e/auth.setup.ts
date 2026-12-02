import { expect, test } from '@playwright/test';
import {
  authFixtures,
  authStatePath,
  recordRequest,
  resetLoginCount,
  trackPageRequests,
} from './auth';

const roles = ['student', 'instructor', 'admin'] as const;

test.describe.configure({ mode: 'serial' });
test.beforeAll(resetLoginCount);

for (const role of roles) {
  if (role !== 'instructor') {
    test(`authenticate as ${role} through the admin return URL`, async ({ page }) => {
      const finishRequestTracking = trackPageRequests(page);
      try {
        await page.goto('/admin');
        await expect(page).toHaveURL((url) => url.pathname === '/login');
        const loginResponse = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === '/api/v1/auth/login' &&
            response.request().method() === 'POST',
        );
        const { email, password } = authFixtures[role];
        await page.getByLabel('Електронна пошта').fill(email);
        await page.getByLabel('Пароль').fill(password);
        await page.getByRole('button', { name: 'Увійти', exact: true }).click();
        const response = await loginResponse;
        expect(response.status()).toBe(200);
        if (role === 'admin') {
          expect((await response.allHeaders())['set-cookie']).toContain('courseforge_session=');
        }
        await expect(page).toHaveURL((url) => url.pathname === '/admin');
        if (role === 'student') {
          await expect(page.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeVisible();
          await expect(page.getByText(authFixtures.student.name)).toBeVisible();
        } else {
          await expect(page.getByRole('heading', { name: 'Курси' })).toBeVisible();
        }
        await page.context().storageState({ path: authStatePath(role) });
      } finally {
        await finishRequestTracking();
      }
    });
    continue;
  }

  test(`authenticate as ${role}`, async ({ request, baseURL }) => {
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const { email, password } = authFixtures[role];
    const response = await request.post('/api/v1/auth/login', {
      data: { email, password },
      headers: { Origin: new URL(baseURL).origin },
    });
    await recordRequest('login');
    expect(response.status()).toBe(200);
    await request.storageState({ path: authStatePath(role) });
  });
}
