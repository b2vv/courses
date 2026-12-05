import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem, TeachComment } from '../domain/teach';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';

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
  readonly onDismiss: () => void;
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
          {/* isPending (not isDisabled) for the in-flight state: a native disabled drops focus to
              <body> while the request runs (B-L7b.1), as on the author-block button below. */}
          <Button variant="secondary" isPending={busy} onPress={onDismiss}>
            {t('teach.workspace.dismissCommentReports')}
          </Button>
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
              name: item.comment.author.displayName ?? t('learn.discussion.formerParticipant'),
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
