import { useRef } from 'react';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem, TeachComment } from '../domain/teach';
import { Button, ConfirmActionDialog, Link } from '../../../presentation/ui';
import { AuthorModerationAction } from './AuthorModerationAction';
import { formatWorkspaceDate } from './format-workspace-date';
import { runLocalWrite, type WorkspaceWrite } from './workspace-write';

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
  runWrite = runLocalWrite,
}: {
  readonly item: ModerationQueueItem & { readonly kind: 'comment'; readonly comment: TeachComment };
  readonly courseSlug?: string;
  readonly busy: boolean;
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
  const name = item.comment.author.displayName ?? t('learn.discussion.formerParticipant');
  const body = Array.from(item.comment.body ?? t('learn.discussion.removed'));
  const excerpt = body.length > 120 ? `${body.slice(0, 120).join('')}…` : body.join('');
  const rowName = `${name} · ${item.comment.lessonTitle} · ${excerpt}`;
  return (
    <li className="ui-list-view-row teach-workspace-row" tabIndex={-1} ref={row}>
      <article className="ui-list-view-layout">
        <div className="ui-list-view-main">
          <p>
            <strong>{name}</strong>
            {item.authorBlocked && (
              <>
                {' '}
                <span className="ui-pill ui-pill--danger">
                  {t('teach.workspace.authorBlocked')}
                </span>
              </>
            )}
          </p>
          <p className="ui-list-view-body">{item.comment.body ?? t('learn.discussion.removed')}</p>
          <div className="ui-list-view-meta">
            <span>{t('teach.workspace.itemKind.comment')}</span>
            {courseSlug ? (
              <Link
                href={`/learn/${courseSlug}/${item.comment.lessonId}`}
                className="ui-list-view-link teach-workspace-lesson-link"
                aria-label={t('teach.workspace.openLesson', { lesson: item.comment.lessonTitle })}
              >
                {item.comment.lessonTitle}
              </Link>
            ) : (
              <span>{item.comment.lessonTitle}</span>
            )}
            <span className="ui-pill ui-pill--warning">
              {t('teach.reviewReports', { count: item.openReports })}
            </span>
            <time dateTime={item.comment.createdAt}>
              {formatWorkspaceDate(item.comment.createdAt, i18n.resolvedLanguage)}
            </time>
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
            onConfirm={() => runWrite(row.current, 'dismiss', onDismiss)}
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
            onConfirm={() => runWrite(row.current, 'remove', onRemove)}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
          <AuthorModerationAction
            blocked={item.authorBlocked}
            pending={authorPending}
            name={name}
            rowName={rowName}
            onBlock={() => runWrite(row.current, 'authorBlock', onBlockAuthor)}
            onUnblock={() => runWrite(row.current, 'authorUnblock', onUnblockAuthor)}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatAuthorError ? { formatError: formatAuthorError } : {})}
          />
        </div>
      </article>
    </li>
  );
}
