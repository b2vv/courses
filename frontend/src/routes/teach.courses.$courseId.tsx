import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createFileRoute,
  Link,
  notFound,
  trimPathRight,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { TeachQueryError, teachModerationQueueQueryKey } from '../app/composition/teach-queries';
import {
  EnrollmentQueryError,
  enrollmentRosterQueryKey,
} from '../app/composition/enrollment-queries';
import { asBrandedId, validEntityId } from '../contracts/course';
import type {
  ModerationQueueItem,
  TeachComment,
  TeachErrorCode,
  WorkspaceWrite,
  WriteKind,
} from '../modules/teach';
import {
  CourseCommentRow,
  CommentModerationRow,
  ReviewModerationRow,
  writeFamily,
} from '../modules/teach';
import {
  CourseRoster,
  enrollmentErrorKey,
  TeachLessonList,
  TeachListPagination,
  workspaceErrorKey,
} from '../modules/teach';
import { Button, ListView, PageHeader, SummaryStrip, Tabs } from '../presentation/ui';
import { ErrorState, Skeleton } from '../presentation/ui/states';
import { reportErrorTranslationKey } from '../modules/enrollment';
import { canAccessAdministration, type Role } from '../modules/identity';
import { namedPageTitle, pageTitleHead } from '../app/composition/page-title';

const moderationReason = 'moderation_reviewed';
const tabs = ['reports', 'participants', 'comments', 'program'] as const;
type CourseTab = (typeof tabs)[number];
type WriteOutcome = { message: string; failed: boolean };
type PendingWrite = {
  target: string;
  kind: WriteKind;
  name: string;
  origin: Element | null;
  row: HTMLLIElement | null;
  panel: Element | null;
  completion?: {
    failed: boolean;
    error: unknown;
    removedByWrite: boolean;
    resolve: (local: boolean) => void;
  };
};
type WriteRecord = PendingWrite | { outcome: WriteOutcome };

function hasPendingWrite(
  writes: ReadonlyMap<number, WriteRecord>,
  target: string,
  kind: WriteKind,
) {
  return Array.from(writes.values()).some(
    (write) =>
      !('outcome' in write) &&
      write.target === target &&
      writeFamily(write.kind) === writeFamily(kind),
  );
}

function loadedCount(count: number, query: { isSuccess: boolean; hasNextPage: boolean }) {
  if (query.isSuccess) return { count, value: `${count}${query.hasNextPage ? '+' : ''}` };
  return undefined;
}

function courseTab(value: unknown): CourseTab | undefined {
  return tabs.find((tab) => tab === value);
}

function courseId(value: string): string {
  if (!validEntityId(value)) throw notFound();
  return value;
}

function isCommentQueueItem(
  item: ModerationQueueItem,
): item is ModerationQueueItem & { readonly kind: 'comment'; readonly comment: TeachComment } {
  return item.kind === 'comment' && item.comment !== null;
}
function isReviewQueueItem(item: ModerationQueueItem): item is ModerationQueueItem & {
  readonly kind: 'review';
  readonly review: NonNullable<ModerationQueueItem['review']>;
} {
  return item.kind === 'review' && item.review !== null;
}

export const Route = createFileRoute('/teach/courses/$courseId')({
  ssr: false,
  validateSearch: (search): { tab?: CourseTab } => {
    const tab = courseTab(search.tab);
    return tab ? { tab } : {};
  },
  loader: ({ context, params }) => {
    const id = courseId(params.courseId);
    void Promise.all([
      context.queryClient.prefetchQuery(context.teach.detail(asBrandedId(id, 'course'))),
      context.queryClient.prefetchInfiniteQuery(context.teach.courseComments(id)),
      context.queryClient.prefetchInfiniteQuery(context.enrollment.roster(id)),
    ]);
    return { courseId: id };
  },
  head: ({ match }) => pageTitleHead(match.context.i18n, 'teach'),
  component: TeachCourseRoute,
  errorComponent: TeachCourseFailure,
});

function TeachCourseFailure({ error }: ErrorComponentProps) {
  const { t } = useTranslation();
  return (
    <section role="alert" className="notice">
      <h1>{t('teach.workspace.loadError')}</h1>
      <p>{t(workspaceErrorKey(teachErrorCode(error), 'load'))}</p>
    </section>
  );
}

function teachErrorCode(error: unknown): TeachErrorCode | undefined {
  return error instanceof TeachQueryError ? error.code : undefined;
}

function authorErrorKey(code: string): string {
  switch (code) {
    case 'enrollment_forbidden':
    case 'grant_transition_invalid':
    case 'membership_conflict':
    case 'comment_not_found':
    case 'review_not_found':
      return code;
    default:
      return 'generic';
  }
}
function TeachCourseRoute() {
  const { courseId: id } = Route.useLoaderData();
  const { identityDependencies } = Route.useRouteContext();
  const session = useQuery({ ...identityDependencies.current(), refetchOnMount: false });
  const actor = session.data;
  if (!actor || !canAccessAdministration(actor)) return null;
  return (
    <TeachCourseEntry
      key={JSON.stringify([id, actor.id, actor.role])}
      id={id}
      actorId={actor.id}
      role={actor.role}
    />
  );
}

function TeachCourseEntry({ id, actorId, role }: { id: string; actorId: string; role: Role }) {
  const { t } = useTranslation();
  const { teach, enrollment, identityDependencies } = Route.useRouteContext();
  // Router matches can retain raw keys omitted by validateSearch.
  const explicitTab = Route.useSearch({ select: (search) => courseTab(search.tab) });
  const pathname = Route.useMatch({ select: (match) => match.pathname });
  const router = useRouter();
  const navigationStatus = useRouterState({ select: (state) => state.status });
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const moderationHeading = useRef<HTMLHeadingElement>(null);
  const moderationList = useRef<HTMLUListElement>(null);
  const tree = useQuery(teach.detail(asBrandedId(id, 'course')));
  const title = tree.data
    ? namedPageTitle(`${tree.data.title} — ${t('pageTitle.teach')}`)
    : undefined;
  useEffect(() => {
    if (title === undefined) return;
    const previous = document.title;
    document.title = title;
    return () => {
      if (document.title === title) document.title = previous;
    };
  }, [title]);
  const comments = useInfiniteQuery(teach.courseComments(id));
  const queue = useInfiniteQuery(teach.moderationQueue(id));
  const roster = useInfiniteQuery(enrollment.roster(id));
  const dismiss = useMutation(teach.dismiss(queryClient, id));
  const remove = useMutation(teach.remove(queryClient, id));
  const dismissReview = useMutation(teach.dismissReview(queryClient, id));
  const removeReview = useMutation(teach.removeReview(queryClient, id));
  const refreshRoster = (_data: unknown, error: unknown) => {
    if (error === null || teachErrorCode(error) === 'membership_conflict') {
      return queryClient.invalidateQueries({ queryKey: enrollmentRosterQueryKey(id) });
    }
    return undefined;
  };
  const refreshQueue = (_data: unknown, error: unknown) => {
    if (
      error === null ||
      (error instanceof EnrollmentQueryError && error.code === 'membership_conflict')
    ) {
      return queryClient.invalidateQueries({ queryKey: teachModerationQueueQueryKey(id) });
    }
    return undefined;
  };
  const blockAuthor = useMutation({ ...teach.blockAuthor(queryClient), onSettled: refreshRoster });
  const unblockAuthor = useMutation({
    ...teach.unblockAuthor(queryClient),
    onSettled: refreshRoster,
  });
  const block = useMutation({ ...enrollment.block(queryClient), onSettled: refreshQueue });
  const unblock = useMutation({ ...enrollment.unblock(queryClient), onSettled: refreshQueue });
  const reportStudent = useMutation(enrollment.reportStudent());
  const commentItems = useMemo(
    () => comments.data?.pages.flatMap((page) => page.comments) ?? [],
    [comments.data],
  );
  const queueItems = useMemo(
    () => queue.data?.pages.flatMap((page) => page.items) ?? [],
    [queue.data],
  );
  const queueError = t(workspaceErrorKey(teachErrorCode(queue.error), 'queue'));
  const commentsError = t(workspaceErrorKey(teachErrorCode(comments.error), 'comments'));
  const rosterEntries = useMemo(
    () => roster.data?.pages.flatMap((page) => page.entries) ?? [],
    [roster.data],
  );
  const counts = {
    reports: loadedCount(queueItems.length, queue),
    participants: loadedCount(rosterEntries.length, roster),
    comments: loadedCount(commentItems.length, comments),
    program: loadedCount(
      tree.data?.modules.reduce((total, module) => total + module.lessons.length, 0) ?? 0,
      { isSuccess: tree.isSuccess, hasNextPage: false },
    ),
  };
  const blockedCount = loadedCount(
    rosterEntries.filter((entry) => entry.state === 'blocked').length,
    { isSuccess: roster.isSuccess && !roster.hasNextPage, hasNextPage: false },
  );
  const countItems = [
    { id: 'reports', metric: counts.reports },
    { id: 'participants', metric: counts.participants },
    { id: 'blocked', metric: blockedCount },
    { id: 'lessons', metric: counts.program },
    { id: 'comments', metric: counts.comments },
  ].flatMap(({ id, metric }) =>
    metric === undefined
      ? []
      : [
          {
            id,
            value: metric.value,
            label: t(`teach.workspace.counts.${id}`, { count: metric.count }),
          },
        ],
  );
  const formatAuthorError = useCallback(
    (error: unknown) =>
      t(
        `teach.authorBlock.errors.${authorErrorKey(teachErrorCode(error) ?? 'dependency_unavailable')}`,
      ),
    [t],
  );
  const formatModerationError = useCallback(
    (error: unknown) => t(workspaceErrorKey(teachErrorCode(error), 'action')),
    [t],
  );
  const workspace = useRef<HTMLDivElement>(null);
  const focusedDialog = useRef<Element | null>(null);
  const [lastTab, setLastTab] = useState(explicitTab);
  if (explicitTab !== undefined && lastTab !== explicitTab) setLastTab(explicitTab);
  const selectionStarted = useRef(explicitTab !== undefined);
  const selectedTab = explicitTab ?? lastTab;
  const previousTab = useRef(selectedTab);
  const writes = useRef(new Map<number, WriteRecord>());
  const nextWriteId = useRef(0);
  const [visibleWrites, setVisibleWrites] = useState<ReadonlyMap<number, WriteRecord>>(
    () => new Map(),
  );
  const publishWrites = useCallback(() => setVisibleWrites(new Map(writes.current)), []);
  const isWritePending = (target: string, kind: WriteKind) =>
    hasPendingWrite(visibleWrites, target, kind);

  function focusSelectedTab() {
    workspace.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }

  function closeOutcome(id: number) {
    focusSelectedTab();
    writes.current.delete(id);
    publishWrites();
  }

  useLayoutEffect(() => {
    if (explicitTab) selectionStarted.current = true;
    const tabChanged = previousTab.current !== selectedTab;
    previousTab.current = selectedTab;
    if (!tabChanged) return;
    const active = document.activeElement;
    if (!focusedDialog.current) {
      if (workspace.current?.contains(active) && active?.matches('[role="tab"]')) {
        focusSelectedTab();
      }
      return;
    }

    focusedDialog.current = null;
    // Wait for the removed dialog's React Aria focus scope to release focus.
    const frame = requestAnimationFrame(focusSelectedTab);
    return () => cancelAnimationFrame(frame);
  }, [explicitTab, selectedTab]);

  useEffect(() => {
    if (selectionStarted.current || explicitTab || navigationStatus !== 'idle') return;
    const firstPage = queue.data?.pages[0];
    if (!firstPage && (!queue.isError || queue.isFetching)) return;

    // A later navigation can already be in history while this course still has a mounted panel.
    const location = router.history.location;
    if (trimPathRight(location.pathname) !== pathname) return;
    const pendingTab = new URLSearchParams(location.search).getAll('tab');
    if (pendingTab.length === 1 && courseTab(pendingTab[0])) return;

    const tab = firstPage?.items.length === 0 ? 'participants' : 'reports';
    selectionStarted.current = true;
    void navigate({
      to: '.',
      params: { courseId: id },
      search: (current) => ({ ...current, tab }),
      replace: true,
    });
  }, [
    explicitTab,
    id,
    navigate,
    navigationStatus,
    pathname,
    queue.data,
    queue.isError,
    queue.isFetching,
    router,
  ]);

  function chooseTab(key: string | number) {
    const tab = courseTab(key);
    if (!tab || trimPathRight(router.history.location.pathname) !== pathname) return;
    selectionStarted.current = true;
    void navigate({
      to: '.',
      params: { courseId: id },
      search: (current) => ({ ...current, tab }),
      replace: true,
    });
  }

  const isCurrentEntry = useCallback(
    (entry: HTMLDivElement | null) => {
      const actor = queryClient.getQueryData(identityDependencies.current().queryKey);
      return (
        entry?.isConnected &&
        workspace.current === entry &&
        actor?.id === actorId &&
        actor.role === role
      );
    },
    [actorId, identityDependencies, queryClient, role],
  );

  const formatWriteOutcome = useCallback(
    (kind: WriteKind, name: string, failed: boolean, error: unknown) => {
      if (!failed) return t(`teach.workspace.writeSuccess.${kind}`, { name });
      const reportError = kind === 'report' ? reportErrorTranslationKey(error) : undefined;
      const reason =
        reportError !== undefined
          ? t(reportError)
          : kind === 'authorBlock' || kind === 'authorUnblock'
            ? formatAuthorError(error)
            : kind === 'block' || kind === 'unblock'
              ? t(`enrollment.errors.${enrollmentErrorKey(error)}`)
              : formatModerationError(error);
      const failure = reportError === 'enrollment.report.errors.generic' ? 'reportGeneric' : kind;
      return t(`teach.workspace.writeFailure.${failure}`, { name, reason });
    },
    [formatAuthorError, formatModerationError, t],
  );

  // Decide ownership after the refreshed panels have committed. The write remains pending
  // until the original dialog can either handle its result or hand it to the entry.
  useLayoutEffect(() => {
    const entry = workspace.current;
    let settled = false;
    for (const [id, write] of visibleWrites) {
      if ('outcome' in write || !write.completion || writes.current.get(id) !== write) continue;
      const { completion } = write;
      let outcome: WriteOutcome | undefined;
      let local = false;
      if (isCurrentEntry(entry)) {
        const rowGone = write.row !== null && !write.row.isConnected;
        if (completion.removedByWrite && rowGone && write.panel?.isConnected) {
          requestAnimationFrame(() => {
            if (
              isCurrentEntry(entry) &&
              write.panel?.isConnected &&
              document.activeElement === document.body
            ) {
              moderationHeading.current?.focus();
            }
          });
        } else if (rowGone || !write.origin?.isConnected) {
          const { failed, error } = completion;
          outcome = {
            failed,
            message: formatWriteOutcome(write.kind, write.name, failed, error),
          };
        } else {
          local = true;
        }
      }
      if (outcome) writes.current.set(id, { outcome });
      else writes.current.delete(id);
      completion.resolve(local);
      settled = true;
    }
    if (settled) publishWrites();
  }, [visibleWrites, isCurrentEntry, formatWriteOutcome, publishWrites]);

  useLayoutEffect(() => {
    const entryWrites = writes.current;
    return () => {
      for (const write of entryWrites.values()) {
        if ('completion' in write) write.completion?.resolve(false);
      }
      entryWrites.clear();
    };
  }, []);

  const runWrite: WorkspaceWrite = async (target, kind, name, origin, action, row = null) => {
    const entry = workspace.current;
    if (!isCurrentEntry(entry) || hasPendingWrite(writes.current, target, kind)) return false;
    for (const [id, write] of writes.current) {
      if ('outcome' in write) writes.current.delete(id);
    }
    const id = nextWriteId.current++;
    const write: PendingWrite = {
      target,
      kind,
      name,
      origin,
      row,
      panel: row?.closest('[role="tabpanel"]') ?? null,
    };
    writes.current.set(id, write);
    publishWrites();

    function settle(failed: boolean, error: unknown, removedByWrite: boolean) {
      // Unmount cleanup owns abandoned records. A mounted entry must publish settlement
      // even if the actor check will suppress the outcome.
      if (!writes.current.has(id)) return false;
      return new Promise<boolean>((resolve) => {
        writes.current.set(id, {
          ...write,
          completion: { failed, error, removedByWrite, resolve },
        });
        publishWrites();
      });
    }
    try {
      const result = await action();
      const local = await settle(false, undefined, row !== null && result === true);
      if (!local || !isCurrentEntry(entry)) return false;
    } catch (error) {
      if ((await settle(true, error, false)) && isCurrentEntry(entry)) throw error;
      return false;
    }
  };

  function outcomeRow(id: number, { message, failed }: WriteOutcome) {
    return (
      <div className="teach-write-outcome" key={id}>
        <p role={failed ? 'alert' : undefined}>{message}</p>
        <Button
          variant="secondary"
          aria-label={t('teach.workspace.closeOutcome', { message })}
          onPress={() => closeOutcome(id)}
        >
          {t('common.close')}
        </Button>
      </div>
    );
  }

  const programPanel = (
    <section aria-labelledby="teach-lessons-heading" className="teach-section">
      <h2 id="teach-lessons-heading" tabIndex={-1}>
        {t('administration.program')}
      </h2>
      {tree.isPending ? (
        <Skeleton label={t('administration.document.loading')} lines={3} />
      ) : tree.isError ? (
        <ErrorState title={t('teach.lessons.loadError')}>
          <Button onPress={() => void tree.refetch()}>{t('common.retry')}</Button>
        </ErrorState>
      ) : (
        <TeachLessonList courseId={id} modules={tree.data.modules} />
      )}
    </section>
  );
  const commentsHeading = useRef<HTMLHeadingElement>(null);
  const commentsList = useRef<HTMLUListElement>(null);
  const commentsPanel = (
    <section aria-labelledby="teach-comments-heading" className="teach-section">
      <h2 id="teach-comments-heading" ref={commentsHeading} tabIndex={-1}>
        {t('teach.workspace.commentsTitle')}
      </h2>
      {comments.isLoading ? <output>{t('teach.workspace.commentsLoading')}</output> : null}
      {comments.error && !comments.isFetchNextPageError ? (
        <div role="alert">
          <p>{commentsError}</p>
          <Button onPress={() => void comments.refetch()}>{t('common.retry')}</Button>
        </div>
      ) : null}
      {comments.isSuccess && commentItems.length === 0 ? (
        <p className="teach-panel-empty">{t('teach.workspace.commentsEmpty')}</p>
      ) : null}
      {commentItems.length > 0 ? (
        <ListView labelledBy="teach-comments-heading" ref={commentsList}>
          {commentItems.map((comment) => (
            <CourseCommentRow key={comment.id} comment={comment} courseSlug={tree.data?.slug} />
          ))}
        </ListView>
      ) : null}
      <TeachListPagination
        list={commentsList}
        heading={commentsHeading}
        label={t('learn.discussion.showMore')}
        error={comments.isFetchNextPageError ? commentsError : undefined}
        hasNextPage={comments.hasNextPage}
        isFetchingNextPage={comments.isFetchingNextPage}
        onLoadMore={() => void comments.fetchNextPage()}
      />
    </section>
  );
  const reportsPanel = (
    <section aria-labelledby="teach-moderation-heading" className="teach-section">
      <h2 id="teach-moderation-heading" ref={moderationHeading} tabIndex={-1}>
        {t('teach.workspace.moderationTitle')}
      </h2>
      {queue.isLoading ? <output>{t('teach.workspace.moderationLoading')}</output> : null}
      {queue.error && !queue.isFetchNextPageError ? (
        <div role="alert">
          <p>{queueError}</p>
          <Button onPress={() => void queue.refetch()}>{t('common.retry')}</Button>
        </div>
      ) : null}
      {!queue.isLoading && queue.error === null && queueItems.length === 0 ? (
        <p className="teach-panel-empty">{t('teach.workspace.moderationEmpty')}</p>
      ) : null}
      {queueItems.length > 0 ? (
        <ListView labelledBy="teach-moderation-heading" ref={moderationList}>
          {queueItems.map((item) =>
            isCommentQueueItem(item) ? (
              <CommentModerationRow
                key={`comment:${item.comment.id}`}
                item={item}
                {...(tree.data ? { courseSlug: tree.data.slug } : {})}
                busy={isWritePending(`comment:${item.comment.id}`, 'dismiss')}
                authorPending={isWritePending(`comment:${item.comment.id}`, 'authorBlock')}
                onDismiss={() =>
                  dismiss.mutateAsync({
                    commentId: item.comment.id,
                    input: { reason: moderationReason },
                  })
                }
                onRemove={() => remove.mutateAsync({ commentId: item.comment.id })}
                fallbackFocus={moderationHeading}
                formatError={formatModerationError}
                onBlockAuthor={() =>
                  blockAuthor.mutateAsync({ kind: 'comment', id: item.comment.id })
                }
                onUnblockAuthor={() =>
                  unblockAuthor.mutateAsync({ kind: 'comment', id: item.comment.id })
                }
                runWrite={runWrite}
                formatAuthorError={formatAuthorError}
              />
            ) : isReviewQueueItem(item) ? (
              <ReviewModerationRow
                key={`review:${item.review.id}`}
                item={item}
                busy={isWritePending(`review:${item.review.id}`, 'dismiss')}
                admin={role === 'admin'}
                authorPending={isWritePending(`review:${item.review.id}`, 'authorBlock')}
                onBlockAuthor={() =>
                  blockAuthor.mutateAsync({ kind: 'review', id: item.review.id })
                }
                onUnblockAuthor={() =>
                  unblockAuthor.mutateAsync({ kind: 'review', id: item.review.id })
                }
                runWrite={runWrite}
                formatAuthorError={formatAuthorError}
                onDismiss={() =>
                  dismissReview.mutateAsync({
                    reviewId: item.review.id,
                    input: { reason: moderationReason },
                  })
                }
                onRemove={() =>
                  removeReview.mutateAsync({
                    reviewId: item.review.id,
                    input: { reason: moderationReason },
                  })
                }
                fallbackFocus={moderationHeading}
                formatError={formatModerationError}
              />
            ) : null,
          )}
        </ListView>
      ) : null}
      <TeachListPagination
        list={moderationList}
        heading={moderationHeading}
        label={t('learn.discussion.showMore')}
        error={queue.isFetchNextPageError ? queueError : undefined}
        hasNextPage={queue.hasNextPage}
        isFetchingNextPage={queue.isFetchingNextPage}
        onLoadMore={() => void queue.fetchNextPage()}
      />
    </section>
  );
  const participantsPanel = (
    <CourseRoster
      entries={rosterEntries}
      isLoading={roster.isLoading}
      error={roster.error}
      hasNextPage={roster.hasNextPage}
      isFetchingNextPage={roster.isFetchingNextPage}
      isFetchNextPageError={roster.isFetchNextPageError}
      isWritePending={isWritePending}
      runWrite={runWrite}
      onRetry={() => void roster.refetch()}
      onLoadMore={() => void roster.fetchNextPage()}
      onBlock={(userId) => block.mutateAsync({ courseId: id, userId })}
      onUnblock={(userId) => unblock.mutateAsync({ courseId: id, userId })}
      onReportStudent={(userId, reason) =>
        reportStudent.mutateAsync({ courseId: id, userId, reason })
      }
    />
  );
  const outcomes = Array.from(visibleWrites).flatMap(([id, write]) =>
    'outcome' in write ? [{ id, ...write.outcome }] : [],
  );
  return (
    <div
      className="teach-workspace"
      ref={workspace}
      onFocusCapture={(event) => {
        focusedDialog.current = event.target.closest('[role="dialog"]');
      }}
    >
      <Link className="ui-link teach-back-link" to={role === 'admin' ? '/admin' : '/teach'}>
        <span aria-hidden="true">←</span>{' '}
        {t(role === 'admin' ? 'common.navCourses' : 'common.navMyCourses')}
      </Link>
      {tree.data ? (
        <PageHeader
          eyebrow={t('pageTitle.teach')}
          title={tree.data.title}
          actions={
            tree.data.status === 'published' ? (
              <Link
                className="ui-button ui-button--secondary"
                to="/courses/$slug"
                params={{ slug: tree.data.slug }}
              >
                {t('teach.workspace.openCourse')}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <h1>{t('pageTitle.teach')}</h1>
      )}
      {countItems.length > 0 && (
        <SummaryStrip label={t('teach.workspace.counts.label')} items={countItems} />
      )}
      <Tabs
        label={t('teach.workspace.tabs.label')}
        selectedKey={selectedTab ?? 'reports'}
        onSelectionChange={chooseTab}
        beforePanels={
          <div className="teach-write-outcomes">
            <div aria-live="polite" aria-relevant="additions">
              {outcomes
                .filter(({ failed }) => !failed)
                .map(({ id, ...outcome }) => outcomeRow(id, outcome))}
            </div>
            {outcomes
              .filter(({ failed }) => failed)
              .map(({ id, ...outcome }) => outcomeRow(id, outcome))}
          </div>
        }
        items={[
          {
            id: 'reports',
            label: t('teach.workspace.tabs.reports'),
            badge: counts.reports?.value,
            content:
              selectedTab === undefined ? (
                <output>{t('teach.workspace.moderationLoading')}</output>
              ) : (
                reportsPanel
              ),
            ...(selectedTab === undefined ? { onPress: () => chooseTab('reports') } : {}),
          },
          {
            id: 'participants',
            label: t('enrollment.roster.title'),
            badge: counts.participants?.value,
            content: participantsPanel,
          },
          {
            id: 'comments',
            label: t('teach.workspace.tabs.comments'),
            badge: counts.comments?.value,
            content: commentsPanel,
          },
          {
            id: 'program',
            label: t('teach.workspace.tabs.program'),
            badge: counts.program?.value,
            content: programPanel,
          },
        ]}
      />
    </div>
  );
}
