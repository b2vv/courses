import {
  deferredConfirmation,
  openConfirmationWithKeyboard,
  pressConfirmWithKeyboard,
} from '../../../test/confirm-action';
import { describe, expect, it, rs } from '@rstest/core';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import type { ModerationQueueItem } from '../domain/teach';
import { ReviewModerationRow } from './ReviewModerationRow';

const item = {
  kind: 'review' as const,
  comment: null,
  openReports: 2,
  authorBlocked: false,
  review: {
    id: '75000000-0000-4000-8000-000000000001',
    authorDisplayName: 'Студентка',
    stars: 2,
    body: 'Лекції зачитані з папірця, практики немає.',
    completedLessons: 1,
    totalLessons: 4,
    createdAt: '2026-10-01T09:00:00Z',
    editedAt: null,
  },
} satisfies ModerationQueueItem;

function renderRow(
  admin: boolean,
  overrides: Partial<Pick<ModerationQueueItem, 'authorBlocked'>> = {},
  handlers: {
    onDismiss?: () => Promise<unknown>;
    onRemove?: () => Promise<unknown>;
    onBlockAuthor?: () => Promise<unknown>;
    onUnblockAuthor?: () => void;
  } = {},
) {
  const onDismiss = handlers.onDismiss ?? rs.fn(async () => {});
  const onRemove = handlers.onRemove ?? rs.fn(async () => {});
  const onBlockAuthor = handlers.onBlockAuthor ?? rs.fn(async () => {});
  const heading = createRef<HTMLHeadingElement>();
  const view = (authorBlocked: boolean, dismissed = false, busy = false) => (
    <>
      <h2 ref={heading} tabIndex={-1}>
        Черга модерації
      </h2>
      <ul>
        {!dismissed && (
          <ReviewModerationRow
            item={{ ...item, authorBlocked }}
            busy={busy}
            admin={admin}
            authorPending={false}
            onDismiss={onDismiss}
            onRemove={onRemove}
            onBlockAuthor={onBlockAuthor}
            onUnblockAuthor={handlers.onUnblockAuthor ?? (() => {})}
            fallbackFocus={heading}
          />
        )}
      </ul>
    </>
  );
  const { rerender } = render(view(overrides.authorBlocked ?? item.authorBlocked));
  return {
    onDismiss,
    onRemove,
    onBlockAuthor,
    heading,
    dismiss: () => rerender(view(false, true)),
    setDismissPending: (busy: boolean) =>
      rerender(view(overrides.authorBlocked ?? item.authorBlocked, false, busy)),
    refresh: (blocked: boolean) => rerender(view(blocked)),
  };
}

describe('teach queue review row', () => {
  it('shows the author, stars for assistive tech, the text and the report count', () => {
    renderRow(false);
    expect(screen.getByText(/Студентка/)).toBeTruthy();
    expect(screen.getByText('★ 2/5').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('2 з 5')).toBeTruthy();
    expect(screen.getByRole('listitem').tagName).toBe('LI');
    expect(screen.getByText('Скарг: 2')).toBeTruthy();
    expect(screen.getByText('Лекції зачитані з папірця, практики немає.')).toBeTruthy();
  });

  it('shows the review type, warning count, minute date and blocked-author pill', () => {
    renderRow(false, { authorBlocked: true });
    const row = within(screen.getByRole('listitem'));
    expect(row.getByText('Відгук на курс')).toBeTruthy();
    expect(row.getByText('Скарг: 2').classList.contains('ui-pill--warning')).toBe(true);
    expect(row.getByText(/^\d{2}\.\d{2}\.\d{4},? \d{2}:\d{2}$/).tagName).toBe('TIME');
    expect(row.getByText('Автор заблокований').classList.contains('ui-pill--danger')).toBe(true);
  });

  it('offers removal only to an admin (G9); the owner can only dismiss (Rt21)', async () => {
    const user = userEvent.setup();
    const pending = deferredConfirmation();
    const onDismiss = rs.fn(async () => {
      owner.dismiss();
    });
    onDismiss.mockImplementationOnce(async () => {
      owner.setDismissPending(true);
      try {
        await pending.promise;
      } finally {
        owner.setDismissPending(false);
      }
    });
    const owner = renderRow(false, {}, { onDismiss });
    expect(screen.queryByRole('button', { name: /^Прибрати відгук · Студентка/ })).toBeNull();
    const label = 'Відхилити скаргу';
    const trigger = screen.getByRole('button', { name: new RegExp(`^${label} · Студентка`) });
    await openConfirmationWithKeyboard(user, trigger, 'Скасувати');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(owner.onDismiss).not.toHaveBeenCalled();
    const dialog = await openConfirmationWithKeyboard(user, trigger, 'Скасувати');
    const confirm = dialog.getByRole('button', { name: label });
    await pressConfirmWithKeyboard(user, confirm);
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(confirm);
    await user.keyboard('{Enter}');
    expect(owner.onDismiss).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(confirm);
    await act(async () => pending.reject(new Error('unavailable')));
    expect(await dialog.findByRole('alert')).toBeTruthy();
    expect(document.activeElement).toBe(confirm);
    await user.keyboard('{Enter}');
    expect(owner.onDismiss).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(item.review.body)).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(owner.heading.current));
  });

  it('lets an admin remove the review', async () => {
    const admin = renderRow(true);
    const trigger = screen.getByRole('button', { name: /^Прибрати відгук · Студентка/ });
    const dialog = () => screen.getByRole('dialog', { name: 'Прибрати відгук?' });
    await userEvent.click(trigger);
    expect(dialog().textContent).toContain('Студентка');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
    expect(admin.onRemove).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await userEvent.click(trigger);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Прибрати відгук' }));
    expect(admin.onRemove).toHaveBeenCalledTimes(1);
  });

  it('blocks the review author from the queue (Lo13)', async () => {
    const onBlockAuthor = rs.fn(async () => {
      owner.refresh(true);
    });
    const owner = renderRow(false, { authorBlocked: false }, { onBlockAuthor });
    expect(screen.queryByRole('button', { name: /^Розблокувати автора · Студентка/ })).toBeNull();
    const browser = userEvent.setup();
    const trigger = screen.getByRole('button', { name: /^Заблокувати автора · Студентка/ });
    await browser.tab();
    await browser.tab();
    expect(document.activeElement).toBe(trigger);
    await browser.keyboard('{Enter}');
    const dialog = within(screen.getByRole('dialog', { name: /Студентка/ }));
    const cancel = dialog.getByRole('button', { name: 'Скасувати' });
    const confirm = dialog.getByRole('button', { name: 'Заблокувати автора' });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
    await browser.tab();
    expect(document.activeElement).toBe(confirm);
    await browser.keyboard('{Enter}');
    expect(owner.onBlockAuthor).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole('button', { name: /^Розблокувати автора · Студентка/ }),
    ).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(owner.heading.current));
  });

  it('cancels review author block with Escape and keeps a failed confirmation in the dialog', async () => {
    const onBlockAuthor = rs.fn(async () => {
      throw new Error('block failed');
    });
    renderRow(false, {}, { onBlockAuthor });
    const browser = userEvent.setup();
    const trigger = screen.getByRole('button', { name: /^Заблокувати автора · Студентка/ });
    const dialog = () =>
      screen.getByRole('dialog', { name: 'Заблокувати автора «Студентка» в обговореннях курсу?' });

    await browser.click(trigger);
    expect(dialog()).toBeTruthy();
    await browser.keyboard('{Escape}');
    expect(onBlockAuthor).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await browser.click(trigger);
    const confirm = within(dialog()).getByRole('button', { name: 'Заблокувати автора' });
    await browser.click(confirm);
    expect(onBlockAuthor).toHaveBeenCalledTimes(1);
    expect((await within(dialog()).findByRole('alert')).textContent).toContain(
      'Не вдалося виконати дію.',
    );
    expect(document.activeElement).toBe(confirm);
  });

  it('offers unblock when the author is already blocked', () => {
    renderRow(false, { authorBlocked: true });
    expect(screen.getByRole('button', { name: /^Розблокувати автора · Студентка/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Заблокувати автора · Студентка/ })).toBeNull();
  });

  it('keeps keyboard focus on the review author action after Unblock refreshes the row', async () => {
    const browser = userEvent.setup();
    const onUnblockAuthor = rs.fn();
    const { refresh } = renderRow(false, { authorBlocked: true }, { onUnblockAuthor });
    const trigger = screen.getByRole('button', { name: /^Розблокувати автора · Студентка/ });
    await browser.tab();
    await browser.tab();
    expect(document.activeElement).toBe(trigger);
    await browser.keyboard('{Enter}');
    expect(onUnblockAuthor).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    refresh(false);
    const block = screen.getByRole('button', { name: /^Заблокувати автора · Студентка/ });
    await waitFor(() => expect(document.activeElement).toBe(block));
  });
});
