import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem } from '../domain/teach';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';
import { AuthorModerationAction } from './AuthorModerationAction';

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
  readonly onDismiss: () => Promise<unknown>;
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
          <ConfirmActionDialog
            trigger={
              <Button variant="secondary" {...(busy ? { 'aria-disabled': true } : {})}>
                {t('teach.dismissReviewReport')}
              </Button>
            }
            triggerDisabled={busy}
            title={t('confirmAction.dismissReviewReports', {
              name: item.review.authorDisplayName ?? t('ratings.formerAuthor'),
            })}
            consequence={t('confirmAction.dismissModerationReportConsequence')}
            confirmLabel={t('teach.dismissReviewReport')}
            onConfirm={onDismiss}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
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
          <AuthorModerationAction
            blocked={item.authorBlocked}
            pending={authorPending}
            name={item.review.authorDisplayName ?? t('ratings.formerAuthor')}
            onBlock={onBlockAuthor}
            onUnblock={onUnblockAuthor}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatAuthorError ? { formatError: formatAuthorError } : {})}
          />
        </div>
      </article>
    </li>
  );
}
