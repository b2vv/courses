import {
  deferredConfirmation,
  openConfirmationWithKeyboard,
  pressConfirmWithKeyboard,
} from '../../../test/confirm-action';
import { expect, rs, test } from '@rstest/core';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { CommentModerationRow } from './CommentModerationRow';

test('confirms a queued comment, and cancel restores focus without removing it', async () => {
  const remove = rs.fn(async () => {});
  renderRow(remove);
  const trigger = screen.getByRole('button', { name: /^Прибрати коментар · Марія/ });
  const dialog = () => screen.getByRole('dialog', { name: 'Прибрати коментар?' });
  await userEvent.click(trigger);
  expect(dialog().textContent).toContain('Марія');
  expect(dialog().textContent).toContain('Основи');
  expect(dialog().textContent).toContain('Коментар до уроку');
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
  expect(remove).not.toHaveBeenCalled();
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  await userEvent.click(trigger);
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Прибрати коментар' }));
  expect(remove).toHaveBeenCalledTimes(1);
});

test('blocks a comment author only after confirmation and restores focus on cancel', async () => {
  const block = rs.fn(async () => {
    refresh(true);
  });
  const { refresh, heading } = renderRow(undefined, block);
  const browser = userEvent.setup();
  const trigger = screen.getByRole('button', { name: /^Заблокувати автора · Марія/ });
  const dialog = () =>
    screen.getByRole('dialog', { name: 'Заблокувати автора «Марія» в обговореннях курсу?' });

  await browser.tab();
  await browser.tab();
  await browser.tab();
  expect(document.activeElement).toBe(trigger);
  await browser.keyboard('{Enter}');
  expect(block).not.toHaveBeenCalled();
  await browser.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
  expect(block).not.toHaveBeenCalled();
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  await browser.keyboard('{Enter}');
  const cancel = within(dialog()).getByRole('button', { name: 'Скасувати' });
  const confirm = within(dialog()).getByRole('button', { name: 'Заблокувати автора' });
  await waitFor(() => expect(document.activeElement).toBe(cancel));
  await browser.tab();
  expect(document.activeElement).toBe(confirm);
  await browser.keyboard('{Enter}');
  expect(block).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole('button', { name: /^Розблокувати автора · Марія/ })).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(heading.current));
});

test('keyboard Unblock keeps focus on the comment author action after refresh', async () => {
  const browser = userEvent.setup();
  const unblock = rs.fn();
  const { refresh } = renderRow(undefined, undefined, true, unblock);
  const trigger = screen.getByRole('button', { name: /^Розблокувати автора · Марія/ });
  await browser.tab();
  await browser.tab();
  await browser.tab();
  expect(document.activeElement).toBe(trigger);
  await browser.keyboard('{Enter}');
  expect(unblock).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);

  refresh(false);
  const block = screen.getByRole('button', { name: /^Заблокувати автора · Марія/ });
  await waitFor(() => expect(document.activeElement).toBe(block));
});

function renderRow(
  remove = rs.fn(async () => {}),
  block = rs.fn(async () => {}),
  initiallyBlocked = false,
  unblock = rs.fn(),
  onDismiss = rs.fn(async () => {}),
  body = 'Коментар до уроку',
) {
  const heading = createRef<HTMLHeadingElement>();
  const view = (authorBlocked: boolean, dismissed = false, busy = false) => (
    <>
      <h2 ref={heading} tabIndex={-1}>
        Черга модерації
      </h2>
      <ul>
        {!dismissed && (
          <CommentModerationRow
            item={{
              kind: 'comment',
              openReports: 1,
              authorBlocked,
              review: null,
              comment: {
                id: 'c1',
                lessonId: 'l1',
                lessonTitle: 'Основи',
                parentId: null,
                author: { displayName: 'Марія' },
                body,
                positionMs: null,
                createdAt: '2026-12-01T00:00:00Z',
                editedAt: null,
                removed: false,
              },
            }}
            {...(body.length > 120 ? { courseSlug: 'course' } : {})}
            busy={busy}
            authorPending={false}
            onDismiss={onDismiss}
            onRemove={remove}
            onBlockAuthor={block}
            onUnblockAuthor={unblock}
            fallbackFocus={heading}
          />
        )}
      </ul>
    </>
  );
  const { rerender } = render(view(initiallyBlocked));
  return {
    heading,
    dismiss: () => rerender(view(initiallyBlocked, true)),
    setDismissPending: (busy: boolean) => rerender(view(initiallyBlocked, false, busy)),
    refresh: (blocked: boolean) => rerender(view(blocked)),
  };
}

test('S4d dismisses a comment report from the keyboard and focuses the refreshed queue', async () => {
  const user = userEvent.setup();
  const pending = deferredConfirmation();
  const onDismiss = rs.fn(async () => {
    row.dismiss();
  });
  onDismiss.mockImplementationOnce(async () => {
    row.setDismissPending(true);
    try {
      await pending.promise;
    } finally {
      row.setDismissPending(false);
    }
  });
  const row = renderRow(undefined, undefined, false, undefined, onDismiss);
  const label = 'Відхилити скарги';
  const trigger = screen.getByRole('button', { name: new RegExp(`^${label} · Марія`) });
  await openConfirmationWithKeyboard(user, trigger, 'Скасувати');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(onDismiss).not.toHaveBeenCalled();
  const dialog = await openConfirmationWithKeyboard(user, trigger, 'Скасувати');
  const confirm = dialog.getByRole('button', { name: label });
  await pressConfirmWithKeyboard(user, confirm);
  expect(trigger.getAttribute('aria-disabled')).toBe('true');
  expect(confirm.getAttribute('aria-disabled')).toBe('true');
  expect(document.activeElement).toBe(confirm);
  await user.keyboard('{Enter}');
  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(confirm);
  await act(async () => pending.reject(new Error('unavailable')));
  expect(await dialog.findByRole('alert')).toBeTruthy();
  expect(document.activeElement).toBe(confirm);
  await user.keyboard('{Enter}');
  expect(onDismiss).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('Коментар до уроку')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(row.heading.current));
});

test('shows the full queued comment and links to its lesson', () => {
  const body = `Коментар ${'довгий '.repeat(35)}кінець`;
  renderRow(undefined, undefined, false, undefined, undefined, body);
  const row = within(screen.getByRole('listitem'));
  expect(row.getByText(body)).toBeTruthy();
  const lesson = row.getByRole('link', { name: 'Основи · Відкрити урок' });
  expect(lesson.textContent).toBe('Основи');
  expect(lesson.getAttribute('href')).toBe('/learn/course/l1');
});

test('shows comment metadata and adds the blocked-author pill on refresh', () => {
  const { refresh } = renderRow();
  const row = within(screen.getByRole('listitem'));
  expect(row.getByText('Коментар')).toBeTruthy();
  expect(row.getByText('Скарг: 1').classList.contains('ui-pill--warning')).toBe(true);
  expect(row.getByText(/^\d{2}\.\d{2}\.\d{4},? \d{2}:\d{2}$/).tagName).toBe('TIME');
  expect(row.queryByText('Автор заблокований')).toBeNull();
  refresh(true);
  expect(row.getByText('Автор заблокований').classList.contains('ui-pill--danger')).toBe(true);
});
