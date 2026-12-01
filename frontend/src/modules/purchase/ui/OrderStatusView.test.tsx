import { expect, test } from '@rstest/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider, createI18n } from '../../../app/providers/i18n';
import type { PurchaseOrder } from '../domain/purchase';
import { OrderStatusView, submitCheckoutForm } from './OrderStatusView';

const pending: PurchaseOrder = {
  id: '60000000-0000-4000-8000-000000000001',
  courseId: '10000000-0000-4000-8000-000000000001',
  amount: { minor: 189000, currency: 'UAH' },
  status: 'pending',
  createdAt: '2026-10-01T10:00:00Z',
  paidAt: null,
};

const actions = {
  isRetrying: false,
  onRetry: () => undefined,
  isCheckingOut: false,
  onCheckout: () => undefined,
};

test.each([
  [
    'pending',
    'Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.',
    'Повернутися до курсу',
    'Перейти до оплати',
  ],
  ['paid', 'Оплату зараховано — курс відкрито.', 'Перейти до курсу', undefined],
  [
    'failed',
    'Оплата не пройшла. Можна спробувати ще раз.',
    'Повернутися до курсу',
    'Спробувати ще раз',
  ],
] as const)(
  'shows the %s order in words with a course link or its catalog fallback',
  (status, message, linkLabel, buttonLabel) => {
    const view = (order: PurchaseOrder, courseSlug?: string) => (
      <OrderStatusView {...actions} order={order} courseSlug={courseSlug} />
    );
    const order = { ...pending, status };
    const { rerender } = render(
      view({ ...order, courseTitle: 'Go на практиці', courseSlug: 'go-basics' }, 'go-basics'),
    );
    const heading = screen.getByRole('heading', { level: 1, name: 'Оплата курсу' });
    expect(heading.nextElementSibling?.textContent).toBe('Go на практиці');
    expect(screen.getByRole('status').textContent).toBe(message);
    const link = screen.getByRole('link', { name: linkLabel });
    expect(link.getAttribute('href')).toBe('/learn/go-basics');
    if (status === 'paid') {
      expect(link.classList.contains('ui-button')).toBe(true);
      expect(link.classList.contains('ui-button--primary')).toBe(true);
    }
    if (buttonLabel !== undefined)
      expect(screen.getByRole('button', { name: buttonLabel })).toBeTruthy();

    rerender(view(order, 'legacy-course'));
    expect(screen.queryByText('Go на практиці')).toBeNull();
    expect(screen.getByRole('link', { name: linkLabel }).getAttribute('href')).toBe(
      '/learn/legacy-course',
    );

    rerender(view(order));
    expect(screen.queryByText('Go на практиці')).toBeNull();
    expect(screen.queryByRole('link', { name: linkLabel })).toBeNull();
    expect(screen.getByRole('link', { name: 'До каталогу' }).getAttribute('href')).toBe('/courses');
  },
);

test.each([undefined, 'legacy-course'])(
  'sends a missing order to the catalog with course hint %s',
  (courseSlug) => {
    render(
      <OrderStatusView
        {...actions}
        order={undefined}
        error="order_not_found"
        courseSlug={courseSlug}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Замовлення не знайдено' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'До каталогу' }).getAttribute('href')).toBe('/courses');
    expect(screen.queryByRole('heading', { name: 'Оплата курсу' })).toBeNull();
  },
);

test('retains the loading and read-failure messages', () => {
  const props = { ...actions, order: undefined, courseSlug: 'legacy-course' };
  const { rerender } = render(<OrderStatusView {...props} />);
  expect(
    screen
      .getByRole('heading', { level: 1, name: 'Оплата курсу' })
      .parentElement?.getAttribute('aria-busy'),
  ).toBe('true');
  expect(screen.getByText('Завантажуємо замовлення…')).toBeTruthy();
  rerender(<OrderStatusView {...props} error="dependency_unavailable" />);
  expect(screen.getByRole('heading', { level: 1, name: 'Оплата курсу' })).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('Не вдалося зв’язатися з сервером.');
  expect(screen.getByRole('link', { name: 'Повернутися до курсу' }).getAttribute('href')).toBe(
    '/learn/legacy-course',
  );
});

test('the payment redirect builds and submits a native form with provider fields', async () => {
  let submitted: HTMLFormElement | undefined;
  const originalRequestSubmit = HTMLFormElement.prototype.requestSubmit;
  HTMLFormElement.prototype.requestSubmit = () => {
    submitted = document.querySelector('form') ?? undefined;
  };
  const user = userEvent.setup();
  render(
    <I18nProvider instance={createI18n('uk')}>
      <OrderStatusView
        order={pending}
        courseSlug="go-basics"
        isRetrying={false}
        onRetry={() => undefined}
        isCheckingOut={false}
        onCheckout={() =>
          submitCheckoutForm({
            action: 'https://secure.wayforpay.com/pay',
            fields: [
              { name: 'merchantAccount', value: 'merchant' },
              { name: 'merchantSignature', value: 'signature' },
            ],
          })
        }
      />
    </I18nProvider>,
  );

  try {
    await user.click(screen.getByRole('button', { name: 'Перейти до оплати' }));
  } finally {
    HTMLFormElement.prototype.requestSubmit = originalRequestSubmit;
  }
  if (submitted === undefined) throw new Error('checkout form was not submitted');
  expect(submitted.method).toBe('post');
  expect(submitted.action).toBe('https://secure.wayforpay.com/pay');
  expect(
    [...submitted.querySelectorAll('input')].map((input) => [input.name, input.value]),
  ).toEqual([
    ['merchantAccount', 'merchant'],
    ['merchantSignature', 'signature'],
  ]);
});
