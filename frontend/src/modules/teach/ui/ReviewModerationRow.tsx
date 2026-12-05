import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem } from '../domain/teach';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';

// A reported review in the instructor queue. Only an admin can remove it (G9); the course owner can only
// dismiss the reports.
export function ReviewModerationRow({
  item,
  busy,
  admin,
  authorPending,
  onDismiss,
  onRemove,
  onBlockAuthor,
  onUnblockAuthor,
  formatAuthorError,
  fallbackFocus,
  formatError,
}: {
  readonly item: ModerationQueueItem & {
    readonly kind: 'review';
    readonly review: NonNullable<ModerationQueueItem['review']>;
  };
  readonly busy: boolean;
  readonly admin: boolean;
  readonly authorPending: boolean;
  readonly onDismiss: () => void;
  readonly onRemove: () => Promise<unknown>;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
  readonly formatError?: (error: unknown) => string;
  readonly onBlockAuthor: () => Promise<unknown>;
  readonly onUnblockAuthor: () => void;
  readonly formatAuthorError?: (error: unknown) => string;
}) {
  const { t } = useTranslation();
  return (
    <li>
      <article>
        <p>
          {item.review.authorDisplayName ?? t('ratings.formerAuthor')}:{' '}
          <span aria-hidden="true">{'★'.repeat(item.review.stars)}</span>
          <span className="sr-only">{t('ratings.stars', { count: item.review.stars })}</span>
        </p>
        <p>{item.review.body}</p>
        <p>{t('teach.reviewReports', { count: item.openReports })}</p>
        <div className="discussion-actions">
          {/* isPending (not isDisabled): a native disabled drops focus to <body> while the
              request runs (B-L7b.1), as on the author-block button below. */}
          <Button variant="secondary" isPending={busy} onPress={onDismiss}>
            {t('teach.dismissReviewReport')}
          </Button>
          {admin ? (
            <ConfirmActionDialog
              trigger={
                <Button variant="danger" {...(busy ? { 'aria-disabled': true } : {})}>
                  {t('teach.removeReview')}
                </Button>
              }
              triggerDisabled={busy}
              title={t('confirmAction.removeReview')}
              consequence={t('confirmAction.removeReviewConsequence', {
                name: item.review.authorDisplayName ?? t('ratings.formerAuthor'),
                stars: item.review.stars,
              })}
              confirmLabel={t('teach.removeReview')}
              onConfirm={onRemove}
              {...(fallbackFocus ? { fallbackFocus } : {})}
              {...(formatError ? { formatError } : {})}
            />
          ) : null}
          <ConfirmActionDialog
            trigger={
              item.authorBlocked ? null : (
                <Button variant="danger" {...(authorPending ? { 'aria-disabled': true } : {})}>
                  {t('teach.blockAuthor')}
                </Button>
              )
            }
            triggerDisabled={authorPending}
            title={t('confirmAction.blockAuthor', {
              name: item.review.authorDisplayName ?? t('ratings.formerAuthor'),
            })}
            consequence={t('confirmAction.blockAuthorConsequence')}
            confirmLabel={t('teach.blockAuthor')}
            onConfirm={onBlockAuthor}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatAuthorError ? { formatError: formatAuthorError } : {})}
          />
          {item.authorBlocked && (
            <Button variant="secondary" isPending={authorPending} onPress={onUnblockAuthor}>
              {t('teach.unblockAuthor')}
            </Button>
          )}
        </div>
      </article>
    </li>
  );
}
