import { expect } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

type User = ReturnType<typeof userEvent.setup>;

export function deferredConfirmation() {
  let reject: (reason: Error) => void = () => {
    throw new Error('Confirmation promise not initialized');
  };
  const promise = new Promise<never>((_resolve, rejectPromise) => {
    reject = rejectPromise;
  });
  return { promise, reject };
}

export async function openConfirmationWithKeyboard(
  user: User,
  trigger: HTMLElement,
  cancelLabel: string,
) {
  for (let tabs = 0; tabs < 80 && document.activeElement !== trigger; tabs++) {
    await user.tab();
  }
  expect(document.activeElement).toBe(trigger);
  await user.keyboard('{Enter}');
  const dialog = await screen.findByRole('dialog');
  const cancel = within(dialog).getByRole('button', { name: cancelLabel });
  await waitFor(() => expect(document.activeElement).toBe(cancel));
  return within(dialog);
}

export async function pressConfirmWithKeyboard(user: User, confirm: HTMLElement) {
  await user.tab();
  expect(document.activeElement).toBe(confirm);
  await user.keyboard('{Enter}');
}
