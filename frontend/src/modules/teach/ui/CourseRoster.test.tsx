import { deferred } from '../../../test/deferred';
import { describe, expect, it, rs } from '@rstest/core';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import type { RosterEntry } from '../../enrollment';
import { CourseRoster } from './CourseRoster';
import {
  openConfirmationWithKeyboard,
  pressConfirmWithKeyboard,
} from '../../../test/confirm-action';

const active = {
  userId: '10000000-0000-4000-8000-000000000001',
  displayName: 'Марія',
  state: 'active',
  enrolledAt: '2026-10-07T10:00:00Z',
  progressPercent: 0,
} satisfies RosterEntry;

function renderRoster(overrides: Partial<ComponentProps<typeof CourseRoster>> = {}) {
  const props = {
    entries: [active],
    isLoading: false,
    error: null,
    hasNextPage: false,
    isFetchingNextPage: false,
    onRetry: rs.fn(),
    onLoadMore: rs.fn(),
    onBlock: rs.fn(async () => {}),
    onUnblock: rs.fn(),
    onReportStudent: rs.fn(async () => {}),
    ...overrides,
  };
  const { rerender } = render(<CourseRoster {...props} />);
  return {
    ...props,
    update: (updates: Partial<ComponentProps<typeof CourseRoster>>) =>
      rerender(<CourseRoster {...props} {...updates} />),
  };
}

describe('CourseRoster', () => {
  it('renders an accessible 0% progress row and blocks an active participant', async () => {
    const roster = renderRoster();
    const progress = screen.getByRole('progressbar', { name: '0% пройдено' });
    expect(progress.getAttribute('aria-valuenow')).toBe('0');
    expect(progress.textContent).toBe('0% пройдено');
    const list = screen.getByRole('list', { name: 'Учасники' });
    expect(list.tagName).toBe('UL');
    const row = within(list).getByRole('listitem');
    expect(row.tagName).toBe('LI');
    expect(row.querySelector('.ui-pill')?.textContent).toBe('Активний');
    const trigger = screen.getByRole('button', { name: /^Заблокувати · Марія/ });
    const dialog = () => screen.getByRole('dialog', { name: 'Заблокувати учасника?' });
    await userEvent.click(trigger);
    expect(dialog().textContent).toContain(active.displayName);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
    expect(roster.onBlock).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await userEvent.click(trigger);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Заблокувати' }));
    expect(roster.onBlock).toHaveBeenCalledWith(active.userId);
    expect(roster.onBlock).toHaveBeenCalledTimes(1);
  });

  it('shows one progress value and puts Report before the membership action in each row', () => {
    renderRoster({
      entries: [active, { ...active, userId: 'blocked', state: 'blocked', progressPercent: 50 }],
    });
    const [activeRow, blockedRow] = screen.getAllByRole('listitem');
    if (!activeRow || !blockedRow) throw new Error('Expected active and blocked roster rows');
    expect(within(activeRow).getByRole('heading', { name: 'Марія', level: 3 })).toBeTruthy();
    expect(within(blockedRow).getAllByText('50% пройдено')).toHaveLength(1);
    expect(within(activeRow).getAllByRole('button')).toEqual([
      within(activeRow).getByRole('button', { name: /^Поскаржитися · Марія/ }),
      within(activeRow).getByRole('button', { name: /^Заблокувати · Марія/ }),
    ]);
    expect(within(blockedRow).getAllByRole('button')).toEqual([
      within(blockedRow).getByRole('button', { name: /^Поскаржитися · Марія/ }),
      within(blockedRow).getByRole('button', { name: /^Розблокувати · Марія/ }),
    ]);
  });

  it('anonymizes a missing display name and offers unblock for a blocked participant', async () => {
    const roster = renderRoster({
      entries: [{ ...active, displayName: '', state: 'blocked', progressPercent: 50 }],
    });
    expect(screen.getByText('Колишній учасник')).toBeTruthy();
    expect(screen.getByText('Заблокований')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /^Розблокувати · Колишній учасник/ }));
    expect(roster.onUnblock).toHaveBeenCalledWith(active.userId);
  });

  it('identifies a blocked target before and after a matching row arrives on the next page', async () => {
    const first = { ...active, state: 'blocked' } as const;
    const next = { ...first, userId: '10000000-0000-4000-8000-000000000002' };
    const roster = renderRoster({ entries: [first], hasNextPage: true });
    expect(screen.getByText(first.userId)).toBeTruthy();
    roster.update({ entries: [first, next], hasNextPage: false });
    expect(screen.getByText(first.userId)).toBeTruthy();
    expect(screen.getByText(next.userId)).toBeTruthy();
    await userEvent.click(
      screen.getByRole('button', { name: new RegExp('^Розблокувати.*' + next.userId) }),
    );
    expect(roster.onUnblock).toHaveBeenCalledExactlyOnceWith(next.userId);
  });

  it('keeps the pending participant report open and the reason available after failure', async () => {
    const pending = deferred<void>();
    const roster = renderRoster({
      onReportStudent: rs.fn(async () => {}).mockImplementationOnce(() => pending.promise),
    });
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: /^Поскаржитися · Марія/ });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Скарга на учасника' });
    const reason = within(dialog).getByRole('textbox');
    await user.type(reason, 'Причина');
    await user.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
    const cancel = within(dialog).getByRole('button', { name: 'Скасувати' });
    expect(cancel.getAttribute('aria-disabled')).toBe('true');
    await user.click(cancel);
    expect(document.activeElement).toBe(cancel);
    await user.keyboard('{Escape}');
    const overlay = dialog.closest<HTMLElement>('.ui-modal-overlay');
    if (!overlay) throw new Error('Missing report overlay');
    await user.click(overlay);
    expect(screen.getByRole('dialog')).toBe(dialog);
    await act(async () => pending.reject(new Error('report_already_open')));
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Скарга вже на розгляді.');
    expect(reason).toHaveProperty('value', 'Причина');
    expect(roster.onReportStudent).toHaveBeenCalledTimes(1);
    await user.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
    expect(roster.onReportStudent).toHaveBeenNthCalledWith(2, active.userId, 'Причина');
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it.each([
    { hasNextPage: false, duplicate: false, showId: false },
    { hasNextPage: true, duplicate: false, showId: true },
    { hasNextPage: false, duplicate: true, showId: true },
  ])(
    'identifies both confirmation targets with roster state %j',
    async ({ hasNextPage, duplicate, showId }) => {
      const other = { ...active, userId: 'other-id' };
      renderRoster({ entries: duplicate ? [active, other] : [active], hasNextPage });
      const [firstRow] = screen.getAllByRole('listitem');
      if (!firstRow) throw new Error('Expected a participant row');
      const row = within(firstRow);
      const reportTrigger = row.getByRole('button', { name: /^Поскаржитися · Марія/ });
      await userEvent.click(reportTrigger);
      const report = screen.getByRole('dialog', { name: 'Скарга на учасника' });
      expect(within(report).getByText('Марія').tagName).toBe('STRONG');
      expect(
        within(report).getByText(
          'Скарга надійде до черги адміністратора. Учасник не отримає її в застосунку.',
        ),
      ).toBeTruthy();
      expect(report.textContent).toContain('Дата запису:');
      expect(report.textContent?.includes(active.userId)).toBe(showId);
      expect(report.textContent).not.toContain(other.userId);
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(document.activeElement).toBe(reportTrigger));

      await userEvent.click(row.getByRole('button', { name: /^Заблокувати · Марія/ }));
      const block = screen.getByRole('dialog', { name: 'Заблокувати учасника?' });
      expect(block.textContent).toContain('Дата запису:');
      expect(block.textContent?.includes(active.userId)).toBe(showId);
      expect(block.textContent).not.toContain(other.userId);
    },
  );

  it('counts, validates and sends the same Go-trimmed code points', async () => {
    const roster = renderRoster();
    await userEvent.click(screen.getByRole('button', { name: /^Поскаржитися · Марія/ }));
    const dialog = within(screen.getByRole('dialog', { name: 'Скарга на учасника' }));
    const reason = dialog.getByRole('textbox', { name: 'Причина скарги' });
    const cancel = dialog.getByRole('button', { name: 'Скасувати' });
    const submit = dialog.getByRole('button', { name: 'Надіслати скаргу' });
    expect(cancel.parentElement).toBe(submit.parentElement);
    expect(cancel.nextElementSibling).toBe(submit);
    expect(reason.getAttribute('required')).not.toBeNull();
    expect(reason.hasAttribute('maxlength')).toBe(false);
    const counter = dialog.getByText('0 / 500');
    expect(reason.getAttribute('aria-describedby')?.split(' ')).toContain(counter.id);
    expect(counter.closest('[aria-live], [role="status"]')).toBeNull();

    fireEvent.change(reason, { target: { value: '\u0085 \u00a0' } });
    expect(counter.textContent).toBe('0 / 500');
    await userEvent.click(submit);
    expect(dialog.getByText('Вкажіть причину скарги.')).toBeTruthy();
    expect(roster.onReportStudent).not.toHaveBeenCalled();

    const validReason = '\ufeff' + '😀'.repeat(499);
    fireEvent.change(reason, { target: { value: `\u0085${validReason}😀 \u0085` } });
    expect(counter.textContent).toBe('501 / 500');
    await userEvent.click(submit);
    expect(dialog.getByText('Введіть щонайбільше 500 символів.')).toBeTruthy();
    expect(roster.onReportStudent).not.toHaveBeenCalled();

    fireEvent.change(reason, { target: { value: `\u0085${validReason} \u0085` } });
    expect(counter.textContent).toBe('500 / 500');
    await userEvent.click(submit);
    expect(roster.onReportStudent).toHaveBeenCalledExactlyOnceWith(active.userId, validReason);
  });

  it('focuses the heading after Block and the replacement button after Unblock', async () => {
    const roster = renderRoster({
      onBlock: async () => roster.update({ entries: [{ ...active, state: 'blocked' }] }),
      onUnblock: () => roster.update({ entries: [active] }),
    });
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: /^Заблокувати · Марія/ });
    await openConfirmationWithKeyboard(user, trigger, 'Скасувати');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    const dialog = await openConfirmationWithKeyboard(user, trigger, 'Скасувати');
    await pressConfirmWithKeyboard(user, dialog.getByRole('button', { name: 'Заблокувати' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Учасники' })),
    );
    await user.click(screen.getByRole('button', { name: /^Розблокувати · Марія/ }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /^Заблокувати · Марія/ }),
      ),
    );
  });

  it('preserves loaded rows and focus on a failed next page, then focuses the first final-page row', async () => {
    const roster = renderRoster({ hasNextPage: true });
    const user = userEvent.setup();
    const more = screen.getByRole('button', { name: 'Показати ще' });
    await user.click(more);
    roster.update({ isFetchingNextPage: true });
    expect(document.activeElement).toBe(more);
    expect(more.hasAttribute('disabled')).toBe(false);
    await user.keyboard('{Enter}');
    expect(roster.onLoadMore).toHaveBeenCalledTimes(1);

    roster.update({ error: new Error('dependency_unavailable'), isFetchNextPageError: true });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(more.parentElement?.querySelector('[role="alert"]')).toBeTruthy();
    expect(document.activeElement).toBe(more);
    expect(screen.queryByRole('button', { name: 'Спробувати ще раз' })).toBeNull();
    await user.click(more);
    expect(roster.onLoadMore).toHaveBeenCalledTimes(2);
    expect(roster.onRetry).not.toHaveBeenCalled();

    roster.update({
      hasNextPage: false,
      entries: [
        active,
        { ...active, userId: 'second', displayName: 'Олена' },
        { ...active, userId: 'third', displayName: 'Іван' },
      ],
    });
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByRole('listitem')[1]?.textContent).toContain('Олена');
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('listitem')[1]));
  });

  it('distinguishes repeated actions for participants with identical displayed details', () => {
    const duplicate = { ...active, userId: '10000000-0000-4000-8000-000000000002' };
    renderRoster({ entries: [active, duplicate] });
    const [first, second] = screen.getAllByRole('listitem');
    expect(first?.textContent).toContain(active.userId);
    expect(second?.textContent).toContain(duplicate.userId);
    expect(
      screen.getByRole('button', { name: new RegExp(`^Поскаржитися · Марія.*${active.userId}$`) }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: new RegExp(`^Поскаржитися · Марія.*${duplicate.userId}$`),
      }),
    ).toBeTruthy();
  });

  it('distinguishes participants when enrollment dates match to the minute only', () => {
    const duplicate = { ...active, userId: 'same-minute', enrolledAt: '2026-10-07T10:00:59Z' };
    const nextMinute = { ...active, userId: 'next-minute', enrolledAt: '2026-10-07T10:01:00Z' };
    renderRoster({ entries: [active, duplicate, nextMinute] });
    const dates = screen.getAllByText(/^\d{2}\.\d{2}\.\d{4},? \d{2}:\d{2}$/);
    expect(dates).toHaveLength(3);
    expect(dates[0]?.textContent).toBe(dates[1]?.textContent);
    expect(dates[2]?.textContent).not.toBe(dates[1]?.textContent);
    expect(screen.getByText(active.userId)).toBeTruthy();
    expect(screen.getByText(duplicate.userId)).toBeTruthy();
    expect(screen.queryByText(nextMinute.userId)).toBeNull();
  });

  it('names an invalid membership transition instead of a generic failure', async () => {
    const roster = renderRoster({
      entries: [{ ...active, state: 'blocked' }],
      onUnblock: async () => {
        throw new Error('grant_transition_invalid');
      },
    });
    await userEvent.click(screen.getByRole('button', { name: /^Розблокувати · Марія/ }));
    const alert = await screen.findByRole('alert');
    expect(alert.closest('li')).toBeTruthy();
    // The old prop should no longer create a second, panel-wide error.
    const legacyProps = {
      entries: [{ ...active, state: 'blocked' as const }],
      actionError: 'grant_transition_invalid',
    };
    roster.update(legacyProps);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(alert.textContent).toBe('Стан участі вже змінився. Оновіть і спробуйте ще раз.');
  });

  it('shows the required empty state', () => {
    renderRoster({ entries: [] });
    expect(
      screen.getByText('Поки немає учасників', { selector: '.teach-panel-empty' }),
    ).toBeTruthy();
  });

  it('retries an error and loads the next keyset page when available', async () => {
    const retry = renderRoster({ entries: [], error: new Error('dependency_unavailable') });
    await userEvent.click(screen.getByRole('button', { name: 'Спробувати ще раз' }));
    expect(retry.onRetry).toHaveBeenCalledTimes(1);

    const more = renderRoster({ hasNextPage: true });
    await userEvent.click(screen.getByRole('button', { name: 'Показати ще' }));
    expect(more.onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('sends a report for the selected participant and announces success', async () => {
    const roster = renderRoster();
    await userEvent.click(screen.getByRole('button', { name: /^Поскаржитися · Марія/ }));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Причина скарги' }),
      'Образливе повідомлення',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Надіслати скаргу' }));
    expect(roster.onReportStudent).toHaveBeenCalledWith(active.userId, 'Образливе повідомлення');
    expect((await screen.findByRole('status')).textContent).toContain('Скаргу надіслано');
  });

  it('focuses the heading when background revalidation removes an unpressed Show more', () => {
    const roster = renderRoster({ hasNextPage: true });
    const button = screen.getByRole('button', { name: 'Показати ще' });
    button.focus();
    expect(document.activeElement).toBe(button);
    roster.update({ hasNextPage: false });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Учасники' }));
  });

  it('adds a fresh status when a second participant report succeeds', async () => {
    renderRoster({ entries: [active, { ...active, userId: 'another', displayName: 'Іван' }] });
    async function report(name: string) {
      await userEvent.click(
        screen.getByRole('button', { name: new RegExp(`^Поскаржитися · ${name}`) }),
      );
      const dialog = screen.getByRole('dialog');
      await userEvent.type(within(dialog).getByRole('textbox'), 'Спам');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
    await report('Марія');
    const first = screen.getByText('Скаргу надіслано');
    await report('Іван');
    expect(screen.getByText('Скаргу надіслано')).not.toBe(first);
  });
});
