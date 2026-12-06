import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem, TeachComment } from '../domain/teach';
import { Button, ConfirmActionDialog, Link } from '../../../presentation/ui';
import { AuthorModerationAction } from './AuthorModerationAction';

export function CommentLabel({ comment }: { readonly comment: TeachComment }) {
  const { t } = useTranslation();
  return (
    <p>
      {t('teach.workspace.commentLabel', {
        author: comment.author.displayName ?? t('learn.discussion.formerParticipant'),
        body: comment.body ?? t('learn.discussion.removed'),
      })}
    </p>
  );
}

export function CommentModerationRow({
  item,
  courseSlug,
  busy,
  authorPending,
  onDismiss,
  onRemove,
  onBlockAuthor,
  onUnblockAuthor,
  formatAuthorError,
  fallbackFocus,
  formatError,
}: {
  readonly item: ModerationQueueItem & { readonly kind: 'comment'; readonly comment: TeachComment };
  readonly courseSlug?: string;
  readonly busy: boolean;
  readonly authorPending: boolean;
  readonly onDismiss: () => Promise<unknown>;
  readonly onRemove: () => Promise<unknown>;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
  readonly formatError?: (error: unknown) => string;
  readonly onBlockAuthor: () => Promise<unknown>;
  readonly onUnblockAuthor: () => void;
  readonly formatAuthorError?: (error: unknown) => string;
}) {
  const { t, i18n } = useTranslation();
  const name = item.comment.author.displayName ?? t('learn.discussion.formerParticipant');
  const body = Array.from(item.comment.body ?? t('learn.discussion.removed'));
  const excerpt = body.length > 120 ? `${body.slice(0, 120).join('')}…` : body.join('');
  const rowName = `${name} · ${item.comment.lessonTitle} · ${excerpt}`;
  return (
    <li className="ui-list-view-row" tabIndex={-1}>
      <article className="ui-list-view-layout">
        <div className="ui-list-view-main">
          <p>
            <strong>{name}</strong>
          </p>
          <p className="ui-list-view-body">{item.comment.body ?? t('learn.discussion.removed')}</p>
          <div className="ui-list-view-meta">
            {courseSlug ? (
              <Link
                href={`/learn/${courseSlug}/${item.comment.lessonId}`}
                className="ui-list-view-link"
                aria-label={t('teach.workspace.openLesson', { lesson: item.comment.lessonTitle })}
              >
                {item.comment.lessonTitle}
              </Link>
            ) : (
              <span>{item.comment.lessonTitle}</span>
            )}
            <time dateTime={item.comment.createdAt}>
              {new Date(item.comment.createdAt).toLocaleString(i18n.resolvedLanguage)}
            </time>
            <span>{t('teach.reviewReports', { count: item.openReports })}</span>
          </div>
        </div>
        <div className="ui-list-view-actions">
          <ConfirmActionDialog
            trigger={
              <Button
                variant="secondary"
                aria-label={`${t('teach.workspace.dismissCommentReports')} · ${rowName}`}
                {...(busy ? { 'aria-disabled': true } : {})}
              >
                {t('teach.workspace.dismissCommentReports')}
              </Button>
            }
            triggerDisabled={busy}
            title={t('confirmAction.dismissCommentReports', {
              name: item.comment.author.displayName ?? t('learn.discussion.formerParticipant'),
              lesson: item.comment.lessonTitle,
            })}
            consequence={t('confirmAction.dismissModerationReportConsequence')}
            confirmLabel={t('teach.workspace.dismissCommentReports')}
            onConfirm={onDismiss}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
          <ConfirmActionDialog
            trigger={
              <Button
                variant="danger"
                aria-label={`${t('teach.workspace.removeComment')} · ${rowName}`}
                isDisabled={item.comment.removed}
                {...(busy ? { 'aria-disabled': true } : {})}
              >
                {t('teach.workspace.removeComment')}
              </Button>
            }
            triggerDisabled={busy}
            title={t('confirmAction.removeComment')}
            consequence={t('confirmAction.removeCommentConsequence', {
              name: item.comment.author.displayName ?? t('learn.discussion.formerParticipant'),
              lesson: item.comment.lessonTitle,
              excerpt,
            })}
            confirmLabel={t('teach.workspace.removeComment')}
            onConfirm={onRemove}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
          <AuthorModerationAction
            blocked={item.authorBlocked}
            pending={authorPending}
            name={name}
            rowName={rowName}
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
