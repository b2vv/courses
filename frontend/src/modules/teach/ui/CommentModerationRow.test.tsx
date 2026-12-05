import { expect, rs, test } from '@rstest/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommentModerationRow } from './CommentModerationRow';

test('confirms a queued comment, and cancel restores focus without removing it', async () => {
  const remove = rs.fn(async () => {});
  render(
    <ul>
      <CommentModerationRow
        item={{
          kind: 'comment',
          openReports: 1,
          authorBlocked: false,
          review: null,
          comment: {
            id: 'c1',
            lessonId: 'l1',
            lessonTitle: 'Основи',
            parentId: null,
            author: { displayName: 'Марія' },
            body: 'Коментар до уроку',
            positionMs: null,
            createdAt: '2026-12-01T00:00:00Z',
            editedAt: null,
            removed: false,
          },
        }}
        busy={false}
        authorPending={false}
        onDismiss={rs.fn()}
        onRemove={remove}
        onToggleAuthorBlock={rs.fn()}
      />
    </ul>,
  );
  const trigger = screen.getByRole('button', { name: 'Прибрати коментар' });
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
