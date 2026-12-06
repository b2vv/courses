import { expect, rs, test } from '@rstest/core';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createI18n, I18nProvider } from '../../../app/providers/i18n';
import {
  deferredConfirmation,
  openConfirmationWithKeyboard,
  pressConfirmWithKeyboard,
} from '../../../test/confirm-action';
import type { ParticipantReportQueueItem } from '../../enrollment';
import { ParticipantReportQueue } from './ParticipantReportQueue';

const item: ParticipantReportQueueItem = {
  id: 'report-1',
  courseId: 'course-1',
  reporterId: 'reporter-1',
  targetId: 'target-1',
  kind: 'on_lecturer',
  reason: 'Report details',
  state: 'open',
  createdAt: '2026-12-01T00:00:00Z',
  reporterName: 'Student',
  targetName: 'Instructor',
  courseTitle: 'First course',
};

test('S4d resolves a participant report from the keyboard after cancellation and retry', async () => {
  const user = userEvent.setup();
  const pending = deferredConfirmation();
  const resolve = rs.fn(async (_reportId: string) => {});
  resolve.mockReturnValueOnce(pending.promise);

  function Queue() {
    const [items, setItems] = useState([item]);
    const [resolvePending, setResolvePending] = useState(false);
    return (
      <ParticipantReportQueue
        items={items}
        state="open"
        isLoading={false}
        error={null}
        hasNextPage={false}
        isFetchingNextPage={false}
        resolvePending={resolvePending}
        revokePending={false}
        onFilterChange={() => {}}
        onRetry={() => {}}
        onLoadMore={() => {}}
        onRevoke={async () => {}}
        onResolve={async (id) => {
          setResolvePending(true);
          try {
            await resolve(id);
            setItems([]);
          } finally {
            setResolvePending(false);
          }
        }}
      />
    );
  }
  render(
    <I18nProvider instance={createI18n('en')}>
      <Queue />
    </I18nProvider>,
  );
  const trigger = screen.getByRole('button', { name: 'Resolve' });
  await openConfirmationWithKeyboard(user, trigger, 'Cancel');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(resolve).not.toHaveBeenCalled();
  const dialog = await openConfirmationWithKeyboard(user, trigger, 'Cancel');
  expect(
    dialog.getByRole('heading', { name: 'Resolve participant report report-1?' }),
  ).toBeTruthy();
  const confirm = dialog.getByRole('button', { name: 'Resolve' });
  await pressConfirmWithKeyboard(user, confirm);
  expect(trigger.getAttribute('aria-disabled')).toBe('true');
  expect(confirm.getAttribute('aria-disabled')).toBe('true');
  expect(document.activeElement).toBe(confirm);
  await user.keyboard('{Enter}');
  expect(resolve).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(confirm);
  await act(async () => pending.reject(new Error('unavailable')));
  expect(await dialog.findByRole('alert')).toBeTruthy();
  expect(document.activeElement).toBe(confirm);
  expect(resolve).toHaveBeenCalledTimes(1);
  await user.keyboard('{Enter}');
  expect(resolve.mock.calls).toEqual([[item.id], [item.id]]);
  expect(screen.queryByText(item.reason)).toBeNull();
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Participant reports' }),
    ),
  );
});
