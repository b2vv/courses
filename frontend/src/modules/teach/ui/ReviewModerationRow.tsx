import { useRef } from 'react';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem } from '../domain/teach';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';
import { AuthorModerationAction } from './AuthorModerationAction';
import { formatWorkspaceDate } from './format-workspace-date';
import { runLocalWrite, type WorkspaceWrite } from './workspace-write';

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
  runWrite = runLocalWrite,
}: {
  readonly item: ModerationQueueItem & {
    readonly kind: 'review';
    readonly review: NonNullable<ModerationQueueItem['review']>;
  };
  readonly busy: boolean;
  readonly admin: boolean;
  readonly authorPending: boolean;
  readonly onDismiss: (beforeRefresh: () => void) => Promise<unknown>;
  readonly onRemove: (beforeRefresh: () => void) => Promise<unknown>;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
  readonly formatError?: (error: unknown) => string;
  readonly onBlockAuthor: () => Promise<unknown>;
  readonly onUnblockAuthor: () => void | Promise<unknown>;
  readonly runWrite?: WorkspaceWrite;
  readonly formatAuthorError?: (error: unknown) => string;
}) {
  const { t, i18n } = useTranslation();
  const row = useRef<HTMLLIElement>(null);
  const name = item.review.authorDisplayName ?? t('ratings.formerAuthor');
  const excerpt = Array.from(item.review.body).slice(0, 120).join('');
  const rowName = `${name} · ${excerpt}`;
  return (
    <li className="ui-list-view-row teach-workspace-row" tabIndex={-1} ref={row}>
      <article className="ui-list-view-layout">
        <div className="ui-list-view-main">
          <p>
            <strong>{name}</strong> <span aria-hidden="true">★ {item.review.stars}/5</span>
            <span className="sr-only">{t('ratings.stars', { count: item.review.stars })}</span>
            {item.authorBlocked && (
              <>
                {' '}
                <span className="ui-pill ui-pill--danger">
                  {t('teach.workspace.authorBlocked')}
                </span>
              </>
            )}
          </p>
          <p className="ui-list-view-body">{item.review.body}</p>
          <div className="ui-list-view-meta">
            <span>{t('teach.workspace.itemKind.review')}</span>
            <span className="ui-pill ui-pill--warning">
              {t('teach.reviewReports', { count: item.openReports })}
            </span>
            <time dateTime={item.review.createdAt}>
              {formatWorkspaceDate(item.review.createdAt, i18n.resolvedLanguage)}
            </time>
          </div>
        </div>
        <div className="ui-list-view-actions">
          <ConfirmActionDialog
            trigger={
              <Button
                variant="secondary"
                aria-label={`${t('teach.dismissReviewReport')} · ${rowName}`}
                {...(busy ? { 'aria-disabled': true } : {})}
              >
                {t('teach.dismissReviewReport')}
              </Button>
            }
            triggerDisabled={busy}
            title={t('confirmAction.dismissReviewReports', {
              name: item.review.authorDisplayName ?? t('ratings.formerAuthor'),
            })}
            consequence={t('confirmAction.dismissModerationReportConsequence')}
            confirmLabel={t('teach.dismissReviewReport')}
            onConfirm={() => runWrite(row.current, 'dismiss', name, onDismiss)}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
          {admin ? (
            <ConfirmActionDialog
              trigger={
                <Button
                  variant="danger"
                  aria-label={`${t('teach.removeReview')} · ${rowName}`}
                  {...(busy ? { 'aria-disabled': true } : {})}
                >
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
              onConfirm={() => runWrite(row.current, 'remove', name, onRemove)}
              {...(fallbackFocus ? { fallbackFocus } : {})}
              {...(formatError ? { formatError } : {})}
            />
          ) : null}
          <AuthorModerationAction
            blocked={item.authorBlocked}
            pending={authorPending}
            name={name}
            rowName={rowName}
            onBlock={() => runWrite(row.current, 'authorBlock', name, onBlockAuthor)}
            onUnblock={() => runWrite(row.current, 'authorUnblock', name, onUnblockAuthor)}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatAuthorError ? { formatError: formatAuthorError } : {})}
          />
        </div>
      </article>
    </li>
  );
}
