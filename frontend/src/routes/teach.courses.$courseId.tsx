import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createFileRoute,
  Link,
  notFound,
  useRouter,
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
} from '../modules/teach';
import { CourseCommentRow, CommentModerationRow, ReviewModerationRow } from '../modules/teach';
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
import { namedPageTitle, pageTitleHead } from '../app/composition/page-title';

const moderationReason = 'moderation_reviewed';
const tabs = ['reports', 'participants', 'comments', 'program'] as const;
type CourseTab = (typeof tabs)[number];
type WriteOutcome = { id: number; message: string; failed: boolean };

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
  return <TeachCourseEntry key={id} id={id} />;
}

function TeachCourseEntry({ id }: { id: string }) {
  const { t } = useTranslation();
  const { teach } = Route.useRouteContext();
  const { enrollment } = Route.useRouteContext();
  const { identity, teachActor } = Route.useRouteContext();
  // Router matches can retain raw keys omitted by validateSearch.
  const explicitTab = Route.useSearch({ select: (search) => courseTab(search.tab) });
  const pathname = Route.useMatch({ select: (match) => match.pathname });
  const router = useRouter();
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
  const dismiss = useMutation(teach.dismiss(queryClient));
  const remove = useMutation(teach.remove(queryClient));
  const dismissReview = useMutation(teach.dismissReview(queryClient));
  const removeReview = useMutation(teach.removeReview(queryClient));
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
  // Per-row pending: authorActing only SCOPES the spinner to the acted row (keyed by the item id —
  // the kind and target id, never the author's id, Lo14). The busy state itself comes from the
  // mutation's isPending (see authorPending below), which falls back to false when the request
  // settles — so authorActing needs no reset, exactly as CourseRoster's actedUserId. Dropping that
  // multiplier left the flipped button stuck pending and unclickable (Courses 2 review, LR5).
  const [authorActing, setAuthorActing] = useState<string>();
  const confirmBlockAuthor = (kind: 'comment' | 'review', itemId: string) => {
    setAuthorActing(`${kind}:${itemId}`);
    return blockAuthor.mutateAsync({ kind, id: itemId });
  };
  const runUnblockAuthor = (kind: 'comment' | 'review', itemId: string) => {
    setAuthorActing(`${kind}:${itemId}`);
    return unblockAuthor.mutateAsync({ kind, id: itemId });
  };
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
  const formatAuthorError = (error: unknown) =>
    t(
      `teach.authorBlock.errors.${authorErrorKey(teachErrorCode(error) ?? 'dependency_unavailable')}`,
    );
  const formatModerationError = (error: unknown) =>
    t(workspaceErrorKey(teachErrorCode(error), 'action'));
  const workspace = useRef<HTMLDivElement>(null);
  const focusedDialog = useRef<Element | null>(null);
  const queueFocus = useRef(new Map<HTMLLIElement, Element>());
  const [lastTab, setLastTab] = useState(explicitTab);
  if (explicitTab !== undefined && lastTab !== explicitTab) setLastTab(explicitTab);
  const selectionStarted = useRef(explicitTab !== undefined);
  const selectedTab = explicitTab ?? lastTab;
  const previousTab = useRef(selectedTab);
  const [outcomes, setOutcomes] = useState<readonly WriteOutcome[]>([]);
  const nextOutcomeId = useRef(0);

  function focusSelectedTab() {
    workspace.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }

  function closeOutcome(id: number) {
    focusSelectedTab();
    setOutcomes((previous) => previous.filter((outcome) => outcome.id !== id));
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

  useLayoutEffect(() => {
    // React Query settles before React necessarily commits the refreshed queue.
    for (const [row, panel] of queueFocus.current) {
      if (!panel.isConnected || row.isConnected) continue;
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (panel.isConnected && (!active || active.matches('body'))) {
          moderationHeading.current?.focus();
        }
      });
    }
    queueFocus.current.clear();
  }, [queue.data, queue.dataUpdatedAt, queue.errorUpdatedAt, selectedTab]);

  useEffect(() => {
    if (selectionStarted.current || explicitTab) return;
    const firstPage = queue.data?.pages[0];
    if (!firstPage && (!queue.isError || queue.isFetching)) return;

    // A later navigation can already be in history while this course still has a mounted panel.
    const location = router.history.location;
    if (location.pathname !== pathname || router.latestLocation.pathname !== pathname) return;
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
  }, [explicitTab, id, navigate, pathname, queue.data, queue.isError, queue.isFetching, router]);

  function chooseTab(key: string | number) {
    const tab = courseTab(key);
    if (!tab || router.history.location.pathname !== pathname) return;
    selectionStarted.current = true;
    void navigate({
      to: '.',
      params: { courseId: id },
      search: (current) => ({ ...current, tab }),
      replace: true,
    });
  }

  const runWrite: WorkspaceWrite = async (origin, kind, name, action) => {
    setOutcomes([]);
    const id = nextOutcomeId.current++;
    const entry = workspace.current;
    const refresh: { panel: Element | null } = { panel: null };
    function announce(message: string, failed: boolean) {
      if (entry?.isConnected && router.history.location.pathname === pathname) {
        setOutcomes((previous) => [...previous, { id, message, failed }]);
      }
    }
    try {
      const result = await action(() => {
        // A row removed during its own queue refresh uses the existing heading-focus fallback.
        if (!origin?.isConnected) return;
        refresh.panel = origin.closest('[role="tabpanel"]');
        if (refresh.panel) queueFocus.current.set(origin, refresh.panel);
      });
      if (!origin?.isConnected && !refresh.panel?.isConnected) {
        announce(t(`teach.workspace.writeSuccess.${kind}`, { name }), false);
      }
      return result;
    } catch (error) {
      if (!origin?.isConnected) {
        const reportError = kind === 'report' ? reportErrorTranslationKey(error) : undefined;
        const message =
          reportError !== undefined
            ? t(reportError)
            : kind === 'authorBlock' || kind === 'authorUnblock'
              ? formatAuthorError(error)
              : kind === 'block' || kind === 'unblock'
                ? t(`enrollment.errors.${enrollmentErrorKey(error)}`)
                : formatModerationError(error);
        const failure = reportError === 'enrollment.report.errors.generic' ? 'reportGeneric' : kind;
        announce(t(`teach.workspace.writeFailure.${failure}`, { name, reason: message }), true);
      }
      throw error;
    }
  };

  function outcomeRow({ id, message, failed }: WriteOutcome) {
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
                busy={dismiss.isPending || remove.isPending}
                authorPending={
                  (blockAuthor.isPending || unblockAuthor.isPending) &&
                  authorActing === `comment:${item.comment.id}`
                }
                onDismiss={(beforeRefresh) =>
                  dismiss.mutateAsync({
                    commentId: item.comment.id,
                    input: { reason: moderationReason },
                    beforeRefresh,
                  })
                }
                onRemove={(beforeRefresh) => {
                  return remove.mutateAsync({
                    lessonId: item.comment.lessonId,
                    commentId: item.comment.id,
                    beforeRefresh,
                  });
                }}
                fallbackFocus={moderationHeading}
                formatError={formatModerationError}
                onBlockAuthor={() => confirmBlockAuthor('comment', item.comment.id)}
                onUnblockAuthor={() => runUnblockAuthor('comment', item.comment.id)}
                runWrite={runWrite}
                formatAuthorError={formatAuthorError}
              />
            ) : isReviewQueueItem(item) ? (
              <ReviewModerationRow
                key={`review:${item.review.id}`}
                item={item}
                busy={dismissReview.isPending || removeReview.isPending}
                admin={identity.status === 'signed-in' && identity.user.role === 'admin'}
                authorPending={
                  (blockAuthor.isPending || unblockAuthor.isPending) &&
                  authorActing === `review:${item.review.id}`
                }
                onBlockAuthor={() => confirmBlockAuthor('review', item.review.id)}
                onUnblockAuthor={() => runUnblockAuthor('review', item.review.id)}
                runWrite={runWrite}
                formatAuthorError={formatAuthorError}
                onDismiss={(beforeRefresh) =>
                  dismissReview.mutateAsync({
                    reviewId: item.review.id,
                    input: { reason: moderationReason },
                    beforeRefresh,
                  })
                }
                onRemove={(beforeRefresh) => {
                  return removeReview.mutateAsync({
                    reviewId: item.review.id,
                    input: { reason: moderationReason },
                    beforeRefresh,
                  });
                }}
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
      isPending={block.isPending || unblock.isPending}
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
  return (
    <div
      className="teach-workspace"
      ref={workspace}
      onFocusCapture={(event) => {
        focusedDialog.current = event.target.closest('[role="dialog"]');
      }}
    >
      <Link
        className="ui-link teach-back-link"
        to={teachActor.role === 'admin' ? '/admin' : '/teach'}
      >
        <span aria-hidden="true">←</span>{' '}
        {t(teachActor.role === 'admin' ? 'common.navCourses' : 'common.navMyCourses')}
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
              {outcomes.filter(({ failed }) => !failed).map((outcome) => outcomeRow(outcome))}
            </div>
            {outcomes.filter(({ failed }) => failed).map((outcome) => outcomeRow(outcome))}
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
