import { afterAll, afterEach, beforeAll, describe, expect, it } from '@rstest/core';
import { QueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { apiOrigin } from '../../../adapters/api/api-origin';
import { createApiAdminUserRepository } from '../adapters/admin-user-repository';
import { createUserAdministration } from '../application/users';
import { createAdminUserQueries } from '../../../app/composition/admin-user-queries';
import { ensureRouteQuery } from '../../../app/composition/catalog-queries';
import { createI18n, I18nProvider } from '../../../app/providers/i18n';
import type { AdminUser, AdminUserPage } from '../domain/administration';
import type { AuthenticatedUser } from '../../identity';
import { ResetPasswordDialog } from './ResetPasswordDialog';
import { UserListFailure, UserListView } from './UserListView';

const actor: AuthenticatedUser = {
  id: '40000000-0000-4000-8000-000000000003',
  email: 'admin@courseforge.local',
  displayName: 'Administrator',
  emailVerified: true,
  twoFactorEnabled: false,
  role: 'admin',
};
const listedActor: AdminUser = {
  ...actor,
  status: 'active',
  updatedAt: '2026-09-01T00:00:00.000001Z',
};
const listedUser: AdminUser = {
  id: '40000000-0000-4000-8000-000000000001',
  email: 'student@courseforge.local',
  displayName: 'Student',
  role: 'student',
  status: 'active',
  updatedAt: '2026-09-01T00:00:00.000001Z',
};
const secondUser: AdminUser = {
  id: '40000000-0000-4000-8000-000000000002',
  email: 'teacher@courseforge.local',
  displayName: 'Teacher',
  role: 'instructor',
  status: 'active',
  updatedAt: '2026-09-01T00:00:00.000001Z',
};
const firstPage: AdminUserPage = {
  items: [listedUser],
  pagination: { limit: 20, offset: 0, total: 21 },
};
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function renderList(overrides: Partial<React.ComponentProps<typeof UserListView>> = {}) {
  const props: React.ComponentProps<typeof UserListView> = {
    page: firstPage,
    state: { q: '', page: 1, sort: 'name' },
    actor,
    onStatusChange: () => {},
    onRoleChange: () => {},
    onSortChange: () => {},
    onSearch: () => {},
    onPageChange: () => {},
    onClearFilters: () => {},
    onSetStatus: async () => {},
    onDelete: async () => {},
    onResetPassword: async () => {},
    onAuthenticationRequired: () => {},
    ...overrides,
  };
  const view = render(<UserListView {...props} />);
  return {
    ...view,
    refresh: (page: AdminUserPage) => view.rerender(<UserListView {...props} page={page} />),
  };
}

async function tabToBlock(browser: ReturnType<typeof userEvent.setup>, trigger: HTMLElement) {
  // Bound the traversal so a missing tab stop fails without looping through the page indefinitely.
  for (let attempt = 0; attempt < 15 && document.activeElement !== trigger; attempt++) {
    await browser.tab();
  }
  expect(document.activeElement).toBe(trigger);
}

describe('admin user directory', () => {
  it('P07 renders the directory and completes block, restore, reset and delete actions', async () => {
    const browser = userEvent.setup();
    const statuses: string[] = [];
    const resets: Array<{ id: string; password: string }> = [];
    const deletes: string[] = [];
    const { refresh } = renderList({
      onSetStatus: async (id, status) => {
        statuses.push(`${id}:${status}`);
        if (status === 'blocked') {
          refresh({ ...firstPage, items: [{ ...listedUser, status }] });
        }
      },
      onDelete: async (id) => {
        deletes.push(id);
      },
      onResetPassword: async (id, password) => {
        resets.push({ id, password });
      },
    });

    const table = screen.getByRole('table', { name: 'Користувачі' });
    expect(within(table).getByRole('columnheader', { name: 'Користувач' })).toBeTruthy();
    expect(within(table).getByText('Student')).toBeTruthy();
    expect(within(table).getByText('Студент')).toBeTruthy();
    expect(within(table).getByText('Активний')).toBeTruthy();

    const trigger = screen.getByRole('button', { name: 'Заблокувати Student' });
    await tabToBlock(browser, trigger);
    await browser.keyboard('{Enter}');
    const blockDialog = within(
      screen.getByRole('dialog', { name: 'Заблокувати обліковий запис «Student»?' }),
    );
    const cancel = blockDialog.getByRole('button', { name: 'Скасувати' });
    const confirm = blockDialog.getByRole('button', { name: 'Заблокувати' });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
    await browser.tab();
    expect(document.activeElement).toBe(confirm);
    await browser.keyboard('{Enter}');
    await waitFor(() => expect(statuses).toEqual([`${listedUser.id}:blocked`]));

    const restore = await screen.findByRole('button', { name: 'Відновити Student' });
    expect(screen.queryByRole('button', { name: 'Заблокувати Student' })).toBeNull();
    const result = await screen.findByText('Обліковий запис оновлено.');
    await waitFor(() => expect(document.activeElement).toBe(result));
    await browser.click(restore);
    expect(statuses.at(-1)).toBe(`${listedUser.id}:active`);

    await browser.click(screen.getByRole('button', { name: 'Скинути пароль Student' }));
    await browser.type(screen.getByLabelText('Новий пароль'), 'fresh password');
    await browser.click(screen.getByRole('button', { name: 'Зберегти новий пароль' }));
    await waitFor(() =>
      expect(resets).toEqual([{ id: listedUser.id, password: 'fresh password' }]),
    );

    await browser.keyboard('{Escape}');
    const remove = screen.getByRole('button', { name: 'Видалити Student' });
    await browser.click(remove);
    const dialog = () => screen.getByRole('dialog', { name: 'Видалити обліковий запис?' });
    expect(dialog().textContent).toContain(listedUser.email);
    await browser.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
    expect(deletes).toEqual([]);
    await waitFor(() => expect(document.activeElement).toBe(remove));
    await browser.click(remove);
    await browser.click(within(dialog()).getByRole('button', { name: 'Видалити' }));
    expect(deletes).toEqual([listedUser.id]);
  });

  it('confirms account block and returns focus to the block button on cancel', async () => {
    const statuses: string[] = [];
    let release!: () => void;
    const { refresh } = renderList({
      state: { q: '', page: 1, sort: 'name', status: 'active' },
      page: { items: [listedUser, secondUser], pagination: { limit: 20, offset: 0, total: 2 } },
      onSetStatus: (id, status) => {
        statuses.push(`${id}:${status}`);
        return new Promise<void>((resolve) => {
          release = resolve;
        });
      },
    });
    const browser = userEvent.setup();
    const trigger = screen.getByRole('button', { name: 'Заблокувати Student' });
    const dialog = () =>
      screen.getByRole('dialog', { name: 'Заблокувати обліковий запис «Student»?' });
    await tabToBlock(browser, trigger);
    await browser.keyboard('{Enter}');
    expect(dialog().textContent).toContain(listedUser.email);
    expect(statuses).toEqual([]);
    await browser.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
    expect(statuses).toEqual([]);
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    const deleteTeacher = screen.getByRole('button', { name: 'Видалити Teacher' });
    await browser.keyboard('{Enter}');
    const cancel = within(dialog()).getByRole('button', { name: 'Скасувати' });
    const confirm = within(dialog()).getByRole('button', { name: 'Заблокувати' });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
    await browser.tab();
    expect(document.activeElement).toBe(confirm);
    await browser.keyboard('{Enter}');
    expect(statuses).toEqual([`${listedUser.id}:blocked`]);
    expect(document.activeElement).toBe(confirm);
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    expect(deleteTeacher.getAttribute('aria-disabled')).toBe('true');
    refresh({ items: [secondUser], pagination: { limit: 20, offset: 0, total: 1 } });
    release();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Student')).toBeNull();
    const result = await screen.findByText('Обліковий запис оновлено.');
    await waitFor(() => expect(document.activeElement).toBe(result));
  });

  it('P07b locks every row action while one action is in flight and stays axe-clean', async () => {
    const browser = userEvent.setup();
    let release!: () => void;
    const { container } = renderList({
      page: {
        items: [listedUser, { ...secondUser, status: 'blocked' }],
        pagination: { limit: 20, offset: 0, total: 2 },
      },
      onSetStatus: () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    });

    // Restore keeps the directory exposed to axe while its shared action lock is active.
    const restore = screen.getByRole('button', { name: 'Відновити Teacher' });
    await browser.click(restore);
    expect(document.activeElement).toBe(restore);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Заблокувати Student' }).getAttribute('aria-disabled'),
      ).toBe('true'),
    );
    expect(
      screen.getByRole('button', { name: 'Видалити Teacher' }).getAttribute('aria-disabled'),
    ).toBe('true');
    expect((await axe.run(container)).violations).toEqual([]);

    release();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Заблокувати Student' }).hasAttribute('aria-disabled'),
      ).toBe(false),
    );
  });

  it('invokes the role filter and the column-header sort handlers', async () => {
    const browser = userEvent.setup();
    const roles: Array<string | undefined> = [];
    const sorts: string[] = [];
    renderList({
      onRoleChange: (role) => roles.push(role),
      onSortChange: (sort) => sorts.push(sort),
    });

    await browser.click(screen.getByRole('button', { name: /Фільтр за роллю/ }));
    await browser.click(await screen.findByRole('option', { name: 'Викладач' }));
    expect(roles).toEqual(['instructor']);

    // Sort moved from a filter-bar select to interactive column headers: the
    // "Updated" header sorts by the backend `recent` key, "Account" by `name`.
    await browser.click(screen.getByRole('button', { name: 'Оновлено' }));
    expect(sorts).toEqual(['recent']);
    await browser.click(screen.getByRole('button', { name: 'Користувач' }));
    expect(sorts).toEqual(['recent', 'name']);
  });

  it('B02 renders the filtered empty state with a working clear-filters action', async () => {
    const browser = userEvent.setup();
    let cleared = 0;
    renderList({
      page: { items: [], pagination: { limit: 20, offset: 0, total: 0 } },
      state: { q: 'nobody', page: 1, sort: 'name' },
      onClearFilters: () => {
        cleared += 1;
      },
    });

    expect(screen.getByRole('heading', { name: 'Нічого не знайдено' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    // The shared DataTable replaces its footer (pagination) with the empty slot,
    // so an empty page shows no pagination; clear-filters is the way back.
    expect(screen.queryByRole('navigation', { name: 'Сторінки користувачів' })).toBeNull();
    await browser.click(screen.getByRole('button', { name: 'Скинути фільтри' }));
    expect(cleared).toBe(1);
  });

  it('renders the unfiltered empty state without a clear-filters action', () => {
    renderList({ page: { items: [], pagination: { limit: 20, offset: 0, total: 0 } } });
    expect(screen.getByRole('heading', { name: 'Користувачів не знайдено' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Скинути фільтри' })).toBeNull();
  });

  it('resets the caller password and then requests local sign-out', async () => {
    const browser = userEvent.setup();
    let resets = 0;
    let authenticationRequired = 0;
    render(
      <ResetPasswordDialog
        user={listedActor}
        isSelf
        onReset={async () => {
          resets += 1;
        }}
        onAuthenticationRequired={() => {
          authenticationRequired += 1;
        }}
      />,
    );

    await browser.click(screen.getByRole('button', { name: 'Скинути пароль Administrator' }));
    await browser.type(screen.getByLabelText('Новий пароль'), 'new admin password');
    await browser.click(screen.getByRole('button', { name: 'Зберегти новий пароль' }));

    await waitFor(() => expect(resets).toBe(1));
    expect(authenticationRequired).toBe(1);
    expect(screen.getByRole('status').textContent).toContain('Ви вийдете із системи');
  });

  it('keeps the populated directory and reset dialog free of axe violations', async () => {
    const { container } = renderList();
    expect((await axe.run(container)).violations).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Скинути пароль Student' }));
    expect((await axe.run(document.body)).violations).toEqual([]);
  });

  it.each([
    { kind: 'degraded', heading: 'User directory is temporarily unavailable' },
    { kind: 'generic', heading: 'Could not load users' },
  ])('renders and retries the $kind load failure through MSW', async ({ kind, heading }) => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const users = createAdminUserQueries(createUserAdministration(createApiAdminUserRepository()));
    const query = { q: '', limit: 20, offset: 0 };
    let reads = 0;
    server.use(
      http.get(`${apiOrigin()}/api/v1/admin/users`, () => {
        reads += 1;
        return reads === 1
          ? kind === 'degraded'
            ? HttpResponse.json(
                {
                  error: {
                    code: 'dependency_unavailable',
                    message: 'x',
                    requestId: 'a'.repeat(32),
                  },
                },
                { status: 503 },
              )
            : HttpResponse.json({ items: [{ status: 'unknown' }], pagination: {} })
          : HttpResponse.json({ items: [], pagination: { limit: 20, offset: 0, total: 0 } });
      }),
    );
    const root = createRootRoute({ component: Outlet });
    const list = createRoute({
      getParentRoute: () => root,
      path: '/admin/users',
      loader: ({ abortController }) =>
        ensureRouteQuery(queryClient, users.list(query), abortController.signal),
      component: () => <p>Directory recovered</p>,
      errorComponent: UserListFailure,
    });
    const router = createRouter({
      routeTree: root.addChildren([list]),
      history: createMemoryHistory({ initialEntries: ['/admin/users'] }),
      defaultPendingMs: 0,
      defaultPendingMinMs: 0,
      Wrap: ({ children }) => <I18nProvider instance={createI18n('en')}>{children}</I18nProvider>,
    });

    await router.load();
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Directory recovered')).toBeTruthy();
    expect(reads).toBe(2);
  });
});
