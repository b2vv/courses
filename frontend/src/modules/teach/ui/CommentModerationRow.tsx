import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem, TeachComment } from '../domain/teach';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';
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
  const { t } = useTranslation();
  const body = Array.from(item.comment.body ?? t('learn.discussion.removed'));
  const excerpt = body.length > 120 ? `${body.slice(0, 120).join('')}…` : body.join('');
  return (
    <li>
      <article>
        <CommentLabel comment={item.comment} />
        <p>{t('teach.reviewReports', { count: item.openReports })}</p>
        <div className="discussion-actions">
          <ConfirmActionDialog
            trigger={
              <Button variant="secondary" {...(busy ? { 'aria-disabled': true } : {})}>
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
            name={item.comment.author.displayName ?? t('learn.discussion.formerParticipant')}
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
