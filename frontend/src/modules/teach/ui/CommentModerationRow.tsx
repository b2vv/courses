import { useRef } from 'react';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModerationQueueItem, TeachComment } from '../domain/teach';
import { Button, ConfirmActionDialog, Link } from '../../../presentation/ui';
import { AuthorModerationAction } from './AuthorModerationAction';
import { formatTimestamp } from '../../../presentation/format-timestamp';
import { formatWorkspaceDate } from './format-workspace-date';
import { runLocalWrite, type WorkspaceWrite } from './workspace-write';

export function CourseCommentRow({
  comment,
  courseSlug,
}: {
  readonly comment: TeachComment;
  readonly courseSlug: string | undefined;
}) {
  const { t, i18n } = useTranslation();
  const author = comment.author.displayName ?? t('learn.discussion.formerParticipant');
  return (
    <li className="ui-list-view-row teach-workspace-row" tabIndex={-1}>
      <article className="ui-list-view-main">
        <p>
          <strong>{author}</strong>
        </p>
        <p className="ui-list-view-body">
          {comment.removed || comment.body === null ? t('learn.discussion.removed') : comment.body}
        </p>
        <div className="ui-list-view-meta">
          {courseSlug ? (
            <Link
              href={`/learn/${courseSlug}/${comment.lessonId}`}
              className="ui-list-view-link teach-workspace-lesson-link"
              aria-label={t('teach.workspace.openLesson', { lesson: comment.lessonTitle })}
            >
              {comment.lessonTitle}
            </Link>
          ) : (
            <span>{comment.lessonTitle}</span>
          )}
          {comment.positionMs === null ? null : (
            <time dateTime={`PT${comment.positionMs / 1000}S`}>
              {t('teach.workspace.videoTime', { time: formatTimestamp(comment.positionMs) })}
            </time>
          )}
          <time dateTime={comment.createdAt}>
            {formatWorkspaceDate(comment.createdAt, i18n.resolvedLanguage)}
          </time>
        </div>
      </article>
    </li>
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
  runWrite,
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
  readonly onUnblockAuthor: () => void | Promise<unknown>;
  readonly runWrite?: WorkspaceWrite;
  readonly formatAuthorError?: (error: unknown) => string;
}) {
  const { t, i18n } = useTranslation();
  const row = useRef<HTMLLIElement>(null);
  const target = `comment:${item.comment.id}`;
  const write = runWrite ?? runLocalWrite;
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
            onConfirm={(origin) => write(target, 'dismiss', name, origin, onDismiss, row.current)}
            {...(fallbackFocus && !runWrite ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
          <ConfirmActionDialog
            trigger={
              <Button
                variant="danger"
                aria-label={`${t('teach.workspace.removeComment')} · ${rowName}`}
                isDisabled={item.comment.removed && !busy}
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
            onConfirm={(origin) => write(target, 'remove', name, origin, onRemove, row.current)}
            {...(fallbackFocus && !runWrite ? { fallbackFocus } : {})}
            {...(formatError ? { formatError } : {})}
          />
          <AuthorModerationAction
            blocked={item.authorBlocked}
            pending={authorPending}
            name={name}
            rowName={rowName}
            onBlock={(origin) => write(target, 'authorBlock', name, origin, onBlockAuthor)}
            onUnblock={() => write(target, 'authorUnblock', name, row.current, onUnblockAuthor)}
            {...(fallbackFocus ? { fallbackFocus } : {})}
            {...(formatAuthorError ? { formatError: formatAuthorError } : {})}
          />
        </div>
      </article>
    </li>
  );
}
