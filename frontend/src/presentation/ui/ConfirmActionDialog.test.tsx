import { expect, rs, test } from '@rstest/core';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { Button } from './controls';

test('focuses Cancel by default, guards pending submission and keeps failure in the dialog', async () => {
  let rejectAttempt!: (error: Error) => void;
  const attempt = new Promise<void>((_, reject) => {
    rejectAttempt = reject;
  });
  const confirm = rs.fn(() => attempt);
  const user = userEvent.setup();
  render(
    <ConfirmActionDialog
      trigger={<Button>Delete sample</Button>}
      title="Delete sample?"
      consequence="Sample will be removed."
      confirmLabel="Delete"
      onConfirm={confirm}
      formatError={() => 'Try again.'}
    />,
  );
  const trigger = screen.getByRole('button', { name: 'Delete sample' });
  await user.click(trigger);
  const dialog = () => within(screen.getByRole('dialog', { name: 'Delete sample?' }));
  const cancel = () => dialog().getByRole('button', { name: 'Скасувати' });
  await waitFor(() => expect(document.activeElement).toBe(cancel()));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(confirm).not.toHaveBeenCalled();

  await user.keyboard('{Enter}');
  const submit = dialog().getByRole('button', { name: 'Delete' });
  await waitFor(() => expect(document.activeElement).toBe(cancel()));
  await user.tab();
  expect(document.activeElement).toBe(submit);
  await user.keyboard('{Enter}');
  expect(document.activeElement).toBe(submit);
  expect(submit.getAttribute('aria-disabled')).toBe('true');
  await user.dblClick(submit);
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(dialog().getByRole('status').textContent).toBe('Виконуємо дію…');
  await user.keyboard('{Escape}');
  await user.click(cancel());
  expect(dialog().getByRole('status')).toBeTruthy();
  await act(() => rejectAttempt(new Error('unavailable')));
  expect(dialog().getByRole('alert').textContent).toBe('Try again.');
  expect(dialog().queryByRole('status')).toBeNull();
  expect(submit.getAttribute('aria-disabled')).toBeNull();
  await user.tab({ shift: true });
  await user.tab();
  expect(document.activeElement).toBe(submit);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(trigger));

  await user.click(trigger);
  expect(dialog().queryByRole('alert')).toBeNull();
});

test('focuses a stable target when the confirmed row disappears', async () => {
  function List() {
    const heading = useRef<HTMLHeadingElement>(null);
    const [removed, setRemoved] = useState(false);
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          Items
        </h2>
        {!removed && (
          <ConfirmActionDialog
            trigger={<Button>Delete sample</Button>}
            title="Delete sample?"
            consequence="Sample will be removed."
            confirmLabel="Delete"
            fallbackFocus={heading}
            onConfirm={async () => setRemoved(true)}
          />
        )}
      </>
    );
  }
  render(<List />);
  await userEvent.click(screen.getByRole('button', { name: 'Delete sample' }));
  const dialog = screen.getByRole('dialog', { name: 'Delete sample?' });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete sample' })).toBeNull();
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Items' })),
  );
});
