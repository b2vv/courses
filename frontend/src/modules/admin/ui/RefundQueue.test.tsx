import { expect, rs, test } from '@rstest/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RefundQueue } from './RefundQueue';

const orderId = 'order-123';

test.each([
  {
    triggerName: 'Повернути кошти',
    title: 'Позначити замовлення як повернене?',
    confirmLabel: 'Позначити як повернене',
    outcome: 'refund',
  },
  {
    triggerName: 'Відхилити',
    title: 'Відхилити повернення коштів?',
    confirmLabel: 'Відхилити',
    outcome: 'decline',
  },
] as const)(
  'confirms $outcome for the selected order',
  async ({ triggerName, title, confirmLabel, outcome }) => {
    const actions = { refund: rs.fn(async () => {}), decline: rs.fn(async () => {}) };
    render(
      <RefundQueue
        items={[
          {
            orderId,
            courseId: 'course-123',
            userId: 'user-123',
            orderAmountMinor: 100,
            chargedAmountMinor: 100,
            receivedAt: null,
            reason: 'grant_conflict',
            membershipState: null,
            outcome: null,
          },
        ]}
        state="pending"
        isLoading={false}
        error={null}
        revokePending={false}
        onFilterChange={rs.fn()}
        onRetry={rs.fn()}
        onRefund={actions.refund}
        onDecline={actions.decline}
        onRevoke={rs.fn(async () => {})}
      />,
    );
    const trigger = screen.getByRole('button', { name: triggerName });
    const dialog = () => screen.getByRole('dialog', { name: title });
    await userEvent.click(trigger);
    expect(dialog().textContent).toContain(orderId);
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Скасувати' }));
    expect(actions.refund).not.toHaveBeenCalled();
    expect(actions.decline).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await userEvent.click(trigger);
    await userEvent.click(within(dialog()).getByRole('button', { name: confirmLabel }));
    expect(actions[outcome]).toHaveBeenCalledExactlyOnceWith(orderId);
    expect(actions[outcome === 'refund' ? 'decline' : 'refund']).not.toHaveBeenCalled();
  },
);
