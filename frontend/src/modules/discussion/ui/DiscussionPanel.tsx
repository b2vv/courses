import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  DiscussionComment,
  DiscussionErrorCode,
  DiscussionPage,
  PublishDiscussionInput,
} from '../domain/discussion';
import { Button, TextArea } from '../../../presentation/ui';
import { formatDate, formatTimestamp } from '../../../presentation/format-timestamp';

type DiscussionPanelProps = {
  readonly page: DiscussionPage | undefined;
  readonly error?: DiscussionErrorCode;
  readonly isLoading: boolean;
  readonly emailUnverified?: boolean;
  readonly isRefreshing?: boolean;
  readonly isRefreshError?: boolean;
  readonly isNextPageError?: boolean;
  readonly paginationPending?: boolean;
  readonly onRetry: () => unknown;
  readonly onLoadMore?: () => unknown;
  readonly positionMs: number;
  readonly onSeek?: (positionMs: number) => void;
  readonly isCommentRemoved?: (id: string) => boolean;
  readonly isCommentPending?: (id: string) => boolean;
  readonly onPublish: (input: PublishDiscussionInput) => Promise<DiscussionComment>;
  readonly onUpdate: (commentId: string, body: string) => Promise<DiscussionComment> | undefined;
  readonly onRemove: (commentId: string) => Promise<void> | undefined;
  readonly onReport?: (commentId: string) => Promise<void>;
};

type FocusTarget = {
  id?: string;
  action?: 'reply' | 'edit';
  fallbackId?: string;
  fromComposer?: boolean;
};

function moment(position: number) {
  return formatTimestamp(position).replace(/^0(?=\d:)/, '');
}

function useWrite() {
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const run = async <T,>(action: () => Promise<T> | undefined, onSuccess: (value: T) => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(undefined);
    try {
      const request = action();
      if (request !== undefined) onSuccess(await request);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'dependency_unavailable');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };
  return { run, pending, error, clearError: () => setError(undefined) };
}

function WriteError({ error, report = false }: { error?: string | undefined; report?: boolean }) {
  const { t } = useTranslation();
  if (error === undefined) return null;
  const knownReportError = [
    'enrollment_required',
    'enrollment_blocked',
    'dependency_unavailable',
    'request_timeout',
  ].includes(error);
  return (
    <p role="alert">
      {report && !knownReportError
        ? t('learn.discussion.reportError')
        : t(`learn.discussion.errors.${error}`, {
            defaultValue: t('learn.discussion.errors.generic'),
          })}
    </p>
  );
}

type CardProps = Pick<
  DiscussionPanelProps,
  | 'onSeek'
  | 'onPublish'
  | 'onUpdate'
  | 'onRemove'
  | 'onReport'
  | 'emailUnverified'
  | 'isCommentRemoved'
  | 'isCommentPending'
> & {
  readonly comment: DiscussionComment;
  readonly parentId?: string;
  readonly replies: readonly DiscussionComment[];
  readonly canReply: boolean;
  readonly onWritten: (target: FocusTarget) => void;
  readonly nextComment: (id: string) => string | undefined;
};

function CommentCard(props: CardProps) {
  const { comment, replies, canReply, onSeek, onReport, onWritten } = props;
  const { t, i18n } = useTranslation();
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [body, setBody] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [reported, setReported] = useState(false);
  const reply = useWrite();
  const edit = useWrite();
  const remove = useWrite();
  const report = useWrite();
  const removeButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const restoringRemoveFocus = useRef(false);
  const removed = comment.removed || props.isCommentRemoved?.(comment.id) === true;
  const busy = props.isCommentPending?.(comment.id) === true || edit.pending || remove.pending;
  const position = comment.positionMs;

  useLayoutEffect(() => {
    if (confirming) cancelButton.current?.focus();
    else if (restoringRemoveFocus.current) {
      restoringRemoveFocus.current = false;
      removeButton.current?.focus();
    }
  }, [confirming]);

  return (
    <li className="discussion-thread">
      <article className="discussion-comment" tabIndex={-1} data-comment-id={comment.id}>
        <header className="discussion-comment-header">
          <strong>{comment.author.displayName ?? t('learn.discussion.formerParticipant')}</strong>
          <time dateTime={comment.createdAt}>
            {formatDate(comment.createdAt, i18n.resolvedLanguage ?? 'uk')}
          </time>
          {comment.editedAt === null || removed ? null : (
            <span>{t('learn.discussion.edited')}</span>
          )}
        </header>
        {removed || position === null ? null : onSeek === undefined ? (
          <time dateTime={`PT${position / 1000}S`}>{moment(position)}</time>
        ) : (
          <Button
            variant="secondary"
            className="discussion-timestamp"
            onPress={() => onSeek(position)}
          >
            {t('learn.discussion.seek', { time: moment(position) })}
          </Button>
        )}
        {editing && !removed ? (
          <form
            className="discussion-edit-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (body.trim() === '' || busy) return;
              void edit.run(
                () => props.onUpdate(comment.id, body),
                () => {
                  setEditing(false);
                  onWritten({
                    id: comment.id,
                    action: 'edit',
                    ...(props.parentId === undefined ? {} : { fallbackId: props.parentId }),
                  });
                },
              );
            }}
          >
            <TextArea
              label={t('learn.discussion.form.body')}
              value={body}
              onChange={setBody}
              isReadOnly={busy}
            />
            <div className="discussion-actions">
              <Button isPending={busy} isDisabled={body.trim() === ''} type="submit">
                {t('learn.discussion.save')}
              </Button>
              <Button variant="secondary" isPending={busy} onPress={() => setEditing(false)}>
                {t('common.close')}
              </Button>
            </div>
            <WriteError error={edit.error} />
          </form>
        ) : (
          <p className={removed ? 'discussion-body discussion-body-removed' : 'discussion-body'}>
            {removed ? t('learn.discussion.removed') : (comment.body ?? '')}
          </p>
        )}
        {!removed && (
          <>
            <div className="discussion-actions">
              {confirming ? (
                <>
                  <p>{t('learn.discussion.confirmRemove')}</p>
                  <Button
                    variant="danger"
                    isPending={busy}
                    onPress={() => {
                      const nextId = props.nextComment(comment.id);
                      void remove.run(
                        () => props.onRemove(comment.id),
                        () => {
                          setConfirming(false);
                          onWritten({
                            id: comment.id,
                            ...(nextId === undefined ? {} : { fallbackId: nextId }),
                          });
                        },
                      );
                    }}
                  >
                    {t('learn.discussion.remove')}
                  </Button>
                  <Button
                    ref={cancelButton}
                    variant="secondary"
                    className="ui-button--quiet"
                    isPending={busy}
                    onPress={() => {
                      restoringRemoveFocus.current = true;
                      setConfirming(false);
                      remove.clearError();
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                </>
              ) : (
                <>
                  {canReply && (
                    <Button
                      variant="secondary"
                      className="ui-button--quiet"
                      data-comment-action="reply"
                      aria-expanded={replying}
                      isPending={busy}
                      onPress={() => setReplying((value) => !value)}
                    >
                      {t('learn.discussion.reply')}
                    </Button>
                  )}
                  {comment.canEdit && (
                    <Button
                      variant="secondary"
                      className="ui-button--quiet"
                      data-comment-action="edit"
                      isPending={busy}
                      onPress={() => {
                        setBody(comment.body ?? '');
                        edit.clearError();
                        setEditing(true);
                      }}
                    >
                      {t('learn.discussion.edit')}
                    </Button>
                  )}
                  {comment.canRemove && (
                    <Button
                      ref={removeButton}
                      variant="secondary"
                      className="ui-button--quiet"
                      isPending={busy}
                      onPress={() => setConfirming(true)}
                    >
                      {t('learn.discussion.remove')}
                    </Button>
                  )}
                  {!props.emailUnverified && onReport !== undefined && !comment.canEdit && (
                    <Button
                      variant="secondary"
                      className="ui-button--quiet"
                      isPending={busy || report.pending}
                      isDisabled={reported}
                      onPress={() =>
                        void report.run(
                          () => onReport(comment.id),
                          () => setReported(true),
                        )
                      }
                    >
                      {reported ? t('learn.discussion.reported') : t('learn.discussion.report')}
                    </Button>
                  )}
                </>
              )}
            </div>
            <WriteError error={remove.error} />
            <WriteError error={report.error} report />
            {canReply && replying && (
              <form
                className="discussion-reply-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (replyBody.trim() === '') return;
                  void reply.run(
                    () => props.onPublish({ body: replyBody, parentId: comment.id }),
                    () => {
                      setReplying(false);
                      setReplyBody('');
                      onWritten({ id: comment.id, action: 'reply' });
                    },
                  );
                }}
              >
                <TextArea
                  label={t('learn.discussion.form.reply')}
                  value={replyBody}
                  onChange={setReplyBody}
                  isReadOnly={reply.pending}
                />
                <Button
                  isPending={reply.pending}
                  isDisabled={replyBody.trim() === ''}
                  type="submit"
                >
                  {t('learn.discussion.sendReply')}
                </Button>
                <WriteError error={reply.error} />
              </form>
            )}
          </>
        )}
      </article>
      {replies.length > 0 && (
        <ol className="discussion-replies">
          {replies.map((reply) => (
            <CommentCard
              key={reply.id}
              {...props}
              comment={reply}
              parentId={comment.id}
              replies={[]}
              canReply={false}
            />
          ))}
        </ol>
      )}
    </li>
  );
}

export function DiscussionPanel(props: DiscussionPanelProps) {
  const { page, error, onLoadMore, onRetry, onSeek, isLoading } = props;
  const { t } = useTranslation();
  const [body, setBody] = useState('');
  const [position, setPosition] = useState<number | null>(null);
  const publish = useWrite();
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const warning = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);
  const failedFocusTarget = useRef<FocusTarget>(undefined);
  const handledFocusTarget = useRef<FocusTarget>(undefined);
  const [focusTarget, setFocusTarget] = useState<FocusTarget>();
  const cards = () =>
    Array.from(panel.current?.querySelectorAll<HTMLElement>('[data-comment-id]') ?? []);
  const nextComment = (id: string) => {
    const list = cards();
    const index = list.findIndex((card) => card.dataset.commentId === id);
    return index === -1 ? undefined : list[index + 1]?.dataset.commentId;
  };
  useEffect(() => {
    const track = (event: FocusEvent) => {
      if (event.target instanceof Element) {
        lastFocused.current = panel.current?.contains(event.target) ? event.target : null;
      }
    };
    document.addEventListener('focusin', track);
    return () => document.removeEventListener('focusin', track);
  }, []);
  useLayoutEffect(() => {
    if (
      focusTarget === undefined ||
      focusTarget === handledFocusTarget.current ||
      props.isRefreshing
    )
      return;
    handledFocusTarget.current = focusTarget;
    const active = document.activeElement;
    const lostPanelFocus = active === document.body && lastFocused.current?.isConnected === false;
    if (panel.current?.contains(active) || lostPanelFocus) {
      const list = cards();
      const card = list.find((item) => item.dataset.commentId === focusTarget.id);
      const action =
        focusTarget.action &&
        card?.querySelector<HTMLElement>(`[data-comment-action="${focusTarget.action}"]`);
      const fallback = list.find((item) => item.dataset.commentId === focusTarget.fallbackId);
      if (props.isRefreshError && warning.current !== null) {
        failedFocusTarget.current = focusTarget;
        warning.current.focus();
      } else {
        (action || card || fallback || heading.current)?.focus();
      }
    }
    // React Aria must keep a focused Publish button focusable until the target receives focus.
    queueMicrotask(() =>
      setFocusTarget((current) => (current === focusTarget ? undefined : current)),
    );
  }, [focusTarget, props.isRefreshing, props.isRefreshError]);

  const retry = async () => {
    const request = props.isNextPageError ? onLoadMore?.() : onRetry();
    if (request === undefined && props.paginationPending && props.isNextPageError) return;
    await request;
    const previous = failedFocusTarget.current;
    failedFocusTarget.current = undefined;
    setFocusTarget({ ...previous });
  };

  return (
    <section className="discussion-panel" aria-labelledby="discussion-heading" ref={panel}>
      <h2 id="discussion-heading" tabIndex={-1} ref={heading}>
        {t('learn.discussion.heading')}
      </h2>
      {!props.emailUnverified && (
        <form
          className="discussion-compose"
          onSubmit={(event) => {
            event.preventDefault();
            if (body.trim() === '') return;
            void publish.run(
              () => props.onPublish({ body, positionMs: position }),
              (comment) => {
                setBody('');
                setPosition(null);
                setFocusTarget({ id: comment.id, fromComposer: true });
              },
            );
          }}
        >
          <TextArea
            label={t('learn.discussion.form.body')}
            value={body}
            onChange={setBody}
            placeholder={t('learn.discussion.form.prompt')}
            isReadOnly={publish.pending}
          />
          <div className="discussion-compose-actions">
            {(position !== null || onSeek !== undefined) && (
              <div className={position === null ? undefined : 'discussion-moment'}>
                {position !== null && (
                  <span>{t('learn.discussion.form.attached', { time: moment(position) })}</span>
                )}
                <Button
                  variant="secondary"
                  className="ui-button--quiet"
                  isPending={publish.pending}
                  onPress={() => setPosition(position === null ? props.positionMs : null)}
                >
                  {position === null
                    ? t('learn.discussion.form.currentMoment', { time: moment(props.positionMs) })
                    : t('learn.discussion.form.removeMoment')}
                </Button>
              </div>
            )}
            <Button
              className="discussion-publish"
              isPending={publish.pending || focusTarget?.fromComposer === true}
              isDisabled={body.trim() === '' && focusTarget?.fromComposer !== true}
              type="submit"
            >
              {t('learn.discussion.publish')}
            </Button>
          </div>
          <WriteError error={publish.error} />
        </form>
      )}
      {isLoading && <output>{t('learn.discussion.loading')}</output>}
      {!isLoading && error !== undefined && (
        <div className="discussion-warning" role="alert" tabIndex={-1} ref={warning}>
          <p>
            {page === undefined
              ? t(`learn.discussion.errors.${error}`)
              : t(
                  props.isNextPageError
                    ? 'learn.discussion.nextPageError'
                    : 'learn.discussion.refreshError',
                )}
          </p>
          <Button
            isPending={
              props.isRefreshing === true ||
              (props.isNextPageError === true && props.paginationPending === true)
            }
            onPress={() => void retry()}
          >
            {t('common.retry')}
          </Button>
        </div>
      )}
      {page?.threads.length === 0 && <p>{t('learn.discussion.empty')}</p>}
      {page !== undefined && (
        <ol className="discussion-threads" aria-label={t('learn.discussion.heading')}>
          {page.threads.map((thread) => (
            <CommentCard
              key={thread.root.id}
              {...props}
              comment={thread.root}
              replies={thread.replies}
              canReply={!props.emailUnverified}
              onWritten={setFocusTarget}
              nextComment={nextComment}
            />
          ))}
        </ol>
      )}
      {page?.nextCursor != null && onLoadMore !== undefined && (
        <Button
          variant="secondary"
          isPending={props.paginationPending === true}
          onPress={() => void onLoadMore()}
        >
          {t('learn.discussion.showMore')}
        </Button>
      )}
    </section>
  );
}
