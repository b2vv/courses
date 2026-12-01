export type PurchaseStatus = 'pending' | 'paid' | 'failed';

export type PurchasePrice = { readonly minor: number; readonly currency: 'UAH' };

/** A course purchase as the buyer sees it. The amount is the price snapshot taken at start. */
export type PurchaseOrder = {
  readonly id: string;
  readonly courseId: string;
  readonly courseTitle?: string | undefined;
  readonly courseSlug?: string | undefined;
  readonly amount: PurchasePrice;
  readonly status: PurchaseStatus;
  readonly createdAt: string;
  readonly paidAt: string | null;
};

export type CheckoutForm = {
  readonly action: string;
  readonly fields: readonly { readonly name: string; readonly value: string }[];
};

export type PurchaseErrorCode =
  | 'request_cancelled'
  | 'request_timeout'
  | 'invalid_response'
  | 'dependency_unavailable'
  | 'invalid_request'
  | 'authentication_required'
  | 'origin_forbidden'
  | 'email_not_verified'
  | 'admin_not_learner'
  | 'course_already_owned'
  | 'checkout_already_opened'
  | 'order_not_found';

export type PurchaseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: PurchaseErrorCode } };

/** The order no longer changes on its own: stop polling. */
export function isSettled(order: PurchaseOrder): boolean {
  return order.status !== 'pending';
}
