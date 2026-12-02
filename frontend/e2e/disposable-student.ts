import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';

const execute = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));

// Logout tests own a registration session so they can revoke it without consuming a login or
// revoking a session from shared storage.
export const disposableStudentTest = test.extend<{ disposableStudent: string }>({
  disposableStudent: async ({ page, baseURL }, provide) => {
    if (baseURL === undefined) throw new Error('Playwright baseURL is required');
    const headers = { Origin: new URL(baseURL).origin };
    const token = randomUUID();
    const email = `e2e-logout-${token}@example.test`;
    const displayName = `E2E student ${token.slice(0, 8)}`;
    try {
      const registered = await page.request.post('/api/v1/auth/register', {
        headers,
        data: { email, password: token, displayName },
      });
      expect(registered.status(), await registered.text()).toBe(201);
      await provide(displayName);
    } finally {
      // Soft deletion would leave the fixture in platform user counts. The lookup is scoped
      // to the test-generated address, including if registration succeeded before an error.
      await execute(
        'docker',
        [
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
          `DELETE FROM users WHERE email = '${email}'`,
        ],
        { cwd: root, timeout: 60_000 },
      );
    }
  },
});
