import { describe, expect, it, rs } from '@rstest/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    onDismiss?: () => void;
    onRemove?: () => Promise<unknown>;
    onBlockAuthor?: () => Promise<unknown>;
  } = {},
) {
  const onDismiss = handlers.onDismiss ?? rs.fn();
  const onRemove = handlers.onRemove ?? rs.fn(async () => {});
  const onBlockAuthor = handlers.onBlockAuthor ?? rs.fn(async () => {});
  render(
    <ul>
      <ReviewModerationRow
        item={{ ...item, ...overrides }}
        busy={false}
        admin={admin}
        authorPending={false}
        onDismiss={onDismiss}
        onRemove={onRemove}
        onBlockAuthor={onBlockAuthor}
        onUnblockAuthor={rs.fn()}
      />
    </ul>,
  );
  return { onDismiss, onRemove, onBlockAuthor };
}

describe('teach queue review row', () => {
  it('shows the author, stars for assistive tech, the text and the report count', () => {
    renderRow(false);
    expect(screen.getByText(/Студентка/)).toBeTruthy();
    expect(screen.getByText('★★').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('2 з 5')).toBeTruthy();
    expect(screen.getByText('Лекції зачитані з папірця, практики немає.')).toBeTruthy();
  });

  it('offers removal only to an admin (G9); the owner can only dismiss (Rt21)', async () => {
    const owner = renderRow(false);
    expect(screen.queryByRole('button', { name: 'Зняти' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Відхилити/ }));
    expect(owner.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('lets an admin remove the review', async () => {
    const admin = renderRow(true);
    const trigger = screen.getByRole('button', { name: 'Зняти' });
    const dialog = () => screen.getByRole('dialog', { name: 'Зняти відгук?' });
    await userEvent.click(trigger);
    expect(dialog().textContent).toContain('Студентка');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
    expect(admin.onRemove).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await userEvent.click(trigger);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Зняти' }));
    expect(admin.onRemove).toHaveBeenCalledTimes(1);
  });

  it('blocks the review author from the queue (Lo13)', async () => {
    const owner = renderRow(false, { authorBlocked: false });
    expect(screen.queryByRole('button', { name: 'Розблокувати автора' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Заблокувати автора' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: /Студентка/ })).getByRole('button', {
        name: 'Заблокувати автора',
      }),
    );
    expect(owner.onBlockAuthor).toHaveBeenCalledTimes(1);
  });

  it('cancels review author block with Escape and keeps a failed confirmation in the dialog', async () => {
    const onBlockAuthor = rs.fn(async () => {
      throw new Error('block failed');
    });
    renderRow(false, {}, { onBlockAuthor });
    const browser = userEvent.setup();
    const trigger = screen.getByRole('button', { name: 'Заблокувати автора' });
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
    expect(screen.getByRole('button', { name: 'Розблокувати автора' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Заблокувати автора' })).toBeNull();
  });
});
