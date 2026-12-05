import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { createFileRoute, notFound, redirect, useNavigate } from '@tanstack/react-router';
import { AuthoringQueryError } from '../app/composition/admin-queries';
import { ensureRouteQuery } from '../app/composition/catalog-queries';
import { sessionQueryKey } from '../app/composition/identity-queries';
import type { RootIdentity } from '../app/composition/root-identity';
import {
  LearnQueryError,
  learningCourseQueryKey,
  ownReviewQueryKey,
  refreshAfterHeartbeat,
  removedOwnReviewKey,
  reviewMutationKey,
  runReviewMutation,
  savedOwnReviewKey,
  visibleLearningReviews,
} from '../app/composition/learn-queries';
import { parseCourseRoute, parseLessonRoute, previewLessonId } from '../app/router/learn-route';
import { asBrandedId } from '../contracts/course';
import {
  captionQuery,
  lessonInCourse,
  nextLesson,
  predictedAudioLanguage,
  readPreferences,
  reduceCaptionSelection,
} from '../modules/playback';
import type {
  CaptionSelectionEvent,
  LearningCourse,
  LearningLesson,
  PlaybackResult,
} from '../modules/playback';
import { PurchaseQueryError } from '../app/composition/purchase-queries';
import { LockedLessonPanel } from '../modules/purchase';
import { CourseLearningView } from '../presentation/learn/CourseLearningView';
import { LessonPlayer } from '../modules/playback';
import { hasRenderableSections, LessonDocumentView } from '../modules/document';
import { TranscriptPanel } from '../modules/transcript';
import { DiscussionPanel } from '../modules/discussion';
import { LearnRouteFailure, ResendResult } from '../modules/identity';
import { useResendVerification } from '../app/composition/resend-verification';
import { toWebVTT, transcriptPanelState } from '../modules/transcript';
import { LearnEmptyState } from './learn';
import {
  DiscussionQueryError,
  lessonDiscussionQueryKey,
  removedCommentKey,
  runDiscussionMutation,
} from '../app/composition/discussion-queries';
import type { DiscussionErrorCode, DiscussionPage } from '../modules/discussion';
import { ReviewBlock } from '../presentation/learn/ReviewBlock';
import {
  EmailVerificationGate,
  shouldGateLessonPlayback,
} from '../presentation/learn/EmailVerificationGate';
import {
  PreviewRecoveryPage,
  type PreviewRecovery,
} from '../presentation/learn/PreviewRecoveryPage';
import { pageTitleHead } from '../app/composition/page-title';
import { Link } from '../presentation/ui';
import { useTranslation } from 'react-i18next';

const emptyPlaybackChannel = { positionMs: 0, seek: null };

type PlaybackAccess = { mount: symbol } & (
  | { refusal: null }
  | { refusal: 'email'; previousIdentity: number }
  | { refusal: 'course'; previousMembership: number; previousOwner: number; previousCourse: number }
);

export const Route = createFileRoute('/learn/$')({
  ssr: false,
  validateSearch: (search): { preview?: unknown; rev?: unknown } => ({
    ...(Object.hasOwn(search, 'preview') && { preview: search.preview }),
    ...(Object.hasOwn(search, 'rev') && { rev: search.rev }),
  }),
  beforeLoad: async ({ context, params, location, abortController }) => {
    const courseSlug = parseCourseRoute(params._splat);
    if (courseSlug !== null) {
      // Fresh on every entry: «continue» moves as the viewer watches, and a move inside the app
      // keeps the cached course a full page load used to drop (C3b).
      const search = new URLSearchParams(location.searchStr);
      const previewIntent = search.has('preview') || search.has('rev');
      let course: LearningCourse;
      try {
        course = await ensureRouteQuery(
          context.queryClient,
          context.learn.course(courseSlug),
          abortController.signal,
          { fresh: true },
        );
      } catch (error) {
        if (
          previewIntent &&
          error instanceof LearnQueryError &&
          (error.code === 'course_not_found' || error.code === 'course_forbidden')
        ) {
          return {
            lessonRoute: null,
            previewRecovery: { kind: 'unavailable' } satisfies PreviewRecovery,
          };
        }
        if (error instanceof LearnQueryError && error.code === 'course_not_found') throw notFound();
        throw error;
      }
      if (!previewIntent && course.modules.every((module) => module.lessons.length === 0))
        return { lessonRoute: null, course };
      const lessonId = previewIntent ? previewLessonId(search, course) : course.continueLessonId;
      if (lessonId === null) {
        return previewIntent
          ? {
              lessonRoute: null,
              previewRecovery: { kind: 'changed', course } satisfies PreviewRecovery,
            }
          : { lessonRoute: null, course };
      }
      throw redirect({
        to: '/learn/$',
        params: { _splat: `${course.slug}/${lessonId}` },
        search: {},
        replace: true,
        // A one-use token: the lesson it leads to reuses the read just made, so the entry stays
        // at one course read (P03, `e2e/playback.spec.ts`).
        state: (previous) => ({
          ...previous,
          learningContinueRead: context.learn.continueReads.issue(
            `/learn/${course.slug}/${lessonId}`,
          ),
        }),
      });
    }
    const lessonRoute = parseLessonRoute(params._splat);
    if (lessonRoute === null) return { lessonRoute: null };
    context.learn.primeAv1Probe();
    // Fresh on every entry: the player resumes from the lesson's stored position and continues
    // its heartbeat sequence (`LessonPlayer`: `resumeFrom`, `clientSeq`); a cached course from an
    // earlier visit would resume from an old position with an old sequence number (C3b). The one
    // reuse is the read the «continue» redirect above just made: its one-use token is taken here,
    // so a Back or Forward to this history entry later reads again. An age window, a bare mark and
    // a read timestamp all let a later return reuse an old read (Codex review rounds 3, 4, delta).
    const reuse =
      context.learn.continueReads.take(location.state.learningContinueRead, location.pathname) &&
      context.queryClient.getQueryState(learningCourseQueryKey(lessonRoute.slug))?.isInvalidated ===
        false;
    const course = await ensureRouteQuery(
      context.queryClient,
      context.learn.course(lessonRoute.slug),
      abortController.signal,
      { fresh: !reuse },
    ).catch((error: unknown) => {
      if (error instanceof LearnQueryError && error.code === 'course_not_found') throw notFound();
      throw error;
    });
    const found = lessonInCourse(course, lessonRoute.lessonId);
    if (!found.ok) throw notFound();
    return { lessonRoute, lessonPageName: `${found.value.title} · ${course.title}` };
  },
  // `/learn` itself also matches this splat route with an empty splat, and the deepest match names
  // the tab, so the list keeps its own «Моє навчання» title here (LD-3).
  head: ({ match }) =>
    pageTitleHead(
      match.context.i18n,
      match.params._splat ? 'learning' : 'myLearning',
      match.context.lessonPageName,
    ),
  component: LessonRoute,
  errorComponent: LearnRouteFailure,
});

function LessonRoute() {
  const { lessonRoute, course, previewRecovery } = Route.useRouteContext();
  const { _splat } = Route.useParams();
  if (previewRecovery !== undefined && _splat !== undefined)
    return <PreviewRecoveryPage recovery={previewRecovery} slug={_splat} />;
  if (lessonRoute === null) {
    return course?.modules.every((module) => module.lessons.length === 0) ? (
      <LearnComingSoon title={course.title} />
    ) : (
      <LearnEmptyState />
    );
  }
  return <LessonRoutePlayer slug={lessonRoute.slug} lessonId={lessonRoute.lessonId} />;
}

function LearnComingSoon({ title }: { readonly title: string }) {
  const { t } = useTranslation();
  return (
    <section>
      <h1>{title}</h1>
      <p>{t('learn.lessonsComingSoon')}</p>
      <Link href="/courses">{t('catalog.goToCatalog')}</Link>
    </section>
  );
}

function LessonRoutePlayer({
  slug,
  lessonId,
}: {
  readonly slug: string;
  readonly lessonId: string;
}) {
  const { learn, identityDependencies } = Route.useRouteContext();
  // The /learn guard refreshes this query after the root has taken its identity snapshot.
  const viewerQuery = useQuery({ ...identityDependencies.current(), refetchOnMount: false });
  const viewer = viewerQuery.data;
  const courseQuery = useSuspenseQuery(learn.course(slug));
  const course = courseQuery.data;
  if (viewer == null) return null;
  const found = lessonInCourse(course, lessonId);
  if (!found.ok) throw notFound();
  // A locked lesson mounts no player, transcript or discussion: their requests would be
  // refused by the server anyway, and the viewer is shown the way to buy instead.
  if (found.value.locked)
    return (
      <CourseLearningView course={course} lesson={found.value}>
        <LockedLesson course={course} />
      </CourseLearningView>
    );
  return (
    <OpenLesson
      key={JSON.stringify([viewer.id, course.id])}
      courseUpdatedAt={courseQuery.dataUpdatedAt}
      identityUpdatedAt={viewerQuery.isSuccess ? viewerQuery.dataUpdatedAt : 0}
      identity={{ status: 'signed-in', user: viewer }}
      slug={slug}
      course={course}
      lesson={found.value}
    />
  );
}

function LockedLesson({ course }: { readonly course: LearningCourse }) {
  const { learn } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const start = useMutation(learn.purchase.start(queryClient));
  const error =
    start.error instanceof PurchaseQueryError
      ? start.error.code
      : start.error === null
        ? undefined
        : 'dependency_unavailable';
  const buy = () =>
    start.mutate(
      { courseId: course.id },
      {
        onSuccess: (order) =>
          void navigate({
            to: '/orders/$orderId',
            params: { orderId: order.id },
            search: { course: course.slug },
          }),
        onError: (failure) => {
          // Bought in another tab, or by a grant: re-read the outline so the lessons unlock.
          if (failure instanceof PurchaseQueryError && failure.code === 'course_already_owned')
            void queryClient.invalidateQueries({
              queryKey: learningCourseQueryKey(course.slug),
              exact: true,
            });
        },
      },
    );
  return (
    <LockedLessonPanel
      price={course.price}
      isStarting={start.isPending}
      {...(error === undefined || error === 'course_already_owned' ? {} : { error })}
      onBuy={buy}
    />
  );
}

function OpenLesson({
  identity,
  identityUpdatedAt,
  courseUpdatedAt,
  slug,
  course,
  lesson,
}: {
  readonly identity: Extract<RootIdentity, { status: 'signed-in' }>;
  readonly identityUpdatedAt: number;
  readonly courseUpdatedAt: number;
  readonly slug: string;
  readonly course: LearningCourse;
  readonly lesson: LearningLesson;
}) {
  const { learn, identityDependencies, acknowledgedDeletions, enrollment, teach } =
    Route.useRouteContext();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const startPurchase = useMutation(learn.purchase.start(queryClient));
  const resendVerification = useResendVerification(identityDependencies);
  const viewer = identity.user;
  const viewerId = viewer.id;
  const lessonId = lesson.id;
  const mount = useMemo(() => Symbol(`player:${lessonId}`), [lessonId]);
  // An open preview grants access to this lesson. The reviews endpoint checks the whole course.
  const membershipOptions = enrollment.membership(course.id, viewerId);
  const membership = useQuery({
    ...membershipOptions,
    enabled: viewer.role !== 'admin',
    refetchOnMount: 'always',
  });
  const membershipKnown = membership.isSuccess && membership.isFetchedAfterMount;
  const canConsumeAsMember =
    membershipKnown &&
    (membership.data?.state === 'active' || membership.data?.state === 'blocked');
  const checkOwner = viewer.role === 'instructor' && !canConsumeAsMember;
  const ownershipKey = useMemo(
    () => ['learn', 'course-owner', course.id, viewerId] as const,
    [course.id, viewerId],
  );
  const ownership = useQuery({
    queryKey: ownershipKey,
    queryFn: async ({ signal }) => {
      try {
        await teach.readDetail(asBrandedId(course.id, 'course'), signal);
        return true;
      } catch (error) {
        if (
          error instanceof AuthoringQueryError &&
          ['course_forbidden', 'forbidden', 'course_not_found'].includes(error.code)
        )
          return false;
        throw error;
      }
    },
    enabled: checkOwner,
    refetchOnMount: 'always',
  });
  const ownershipKnown = ownership.isSuccess && ownership.isFetchedAfterMount;
  const emailGated = shouldGateLessonPlayback(identity);
  const [playbackAccess, setPlaybackAccess] = useState<PlaybackAccess>({ mount, refusal: null });
  // An unlocked outline alone does not prove access to a free non-preview lesson.
  // Only a successful access read after the refusal can supersede it.
  const courseAccessRestored =
    playbackAccess.refusal === 'course' &&
    ((canConsumeAsMember && membership.dataUpdatedAt > playbackAccess.previousMembership) ||
      (checkOwner &&
        ownershipKnown &&
        ownership.data === true &&
        ownership.dataUpdatedAt > playbackAccess.previousOwner) ||
      (courseUpdatedAt > playbackAccess.previousCourse &&
        (viewer.role === 'admin' || (course.status === 'published' && lesson.isPreview))));
  const emailAccessRestored =
    playbackAccess.refusal === 'email' &&
    !emailGated &&
    identityUpdatedAt > playbackAccess.previousIdentity;
  const refusalCleared =
    playbackAccess.mount !== mount || courseAccessRestored || emailAccessRestored;
  if (refusalCleared) setPlaybackAccess({ mount, refusal: null });
  const playbackRefusal = refusalCleared ? null : playbackAccess.refusal;
  const contributionRefusal = playbackRefusal ?? (emailGated ? 'email' : null);
  const recordPlaybackAccess = useCallback(
    async (result: PlaybackResult<unknown>) => {
      const record = (next: PlaybackAccess) =>
        setPlaybackAccess((current) => (current.mount === mount ? next : current));
      if (result.ok) {
        setPlaybackAccess((current) =>
          current.mount === mount && current.refusal !== null ? { mount, refusal: null } : current,
        );
        return;
      }

      // Invalidation can reuse a pending initial fetch. Discard it before the player's
      // denial refresh so a pre-denial response cannot be used as recovery evidence.
      const discardAccessRead = async (queryKey: QueryKey) => {
        await queryClient.cancelQueries({ queryKey, exact: true });
        return queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
      };
      const { code } = result.error;
      if (code === 'playback_forbidden' || code === 'course_purchase_required') {
        const [previousMembership, previousOwner, previousCourse] = await Promise.all([
          discardAccessRead(enrollment.membership(course.id, viewerId).queryKey),
          discardAccessRead(ownershipKey),
          discardAccessRead(learningCourseQueryKey(slug)),
        ]);
        record({ mount, refusal: 'course', previousMembership, previousOwner, previousCourse });
        void queryClient.invalidateQueries({ queryKey: ownershipKey, exact: true });
      } else if (code === 'email_not_verified') {
        const previousIdentity = await discardAccessRead(sessionQueryKey);
        record({ mount, refusal: 'email', previousIdentity });
      }
    },
    [course.id, enrollment, mount, ownershipKey, queryClient, slug, viewerId],
  );
  const [captionState, setCaptionState] = useState<{
    mount: symbol;
    record: CaptionSelectionEvent | null;
  }>({ mount, record: null });
  // Synchronize identity during render, retaining the one record. A delayed callback from the
  // previous player must compare against the CURRENT mount, not a mount captured in its closure.
  if (captionState.mount !== mount) setCaptionState({ ...captionState, mount });
  const captionRecord = captionState.record;
  const onCaptionSelection = useCallback((event: CaptionSelectionEvent) => {
    setCaptionState((current) => {
      const record = reduceCaptionSelection(current.mount, current.record, event);
      return record === current.record ? current : { ...current, record };
    });
  }, []);
  const query = captionQuery({
    locked: lesson.locked,
    emailGated,
    ready: lesson.videoState === 'ready',
    mount,
    record: captionRecord,
    predictedLanguage: predictedAudioLanguage(lesson.audioTracks, readPreferences().audioLanguage),
  });
  const language = query.mode === 'exact' ? query.language : undefined;
  const refreshAccess = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: learningCourseQueryKey(slug), exact: true }),
      queryClient.invalidateQueries({
        queryKey: enrollment.membership(course.id, viewerId).queryKey,
        exact: true,
      }),
    ]);
  }, [course.id, enrollment, queryClient, slug, viewerId]);
  const actions = useMemo(
    () => ({
      play: async () => {
        const result = await learn.playback.play(lessonId);
        await recordPlaybackAccess(result);
        return result;
      },
      heartbeat: async (heartbeat: Parameters<typeof learn.playback.heartbeat>[0]) => {
        const result = await learn.playback.heartbeat(heartbeat);
        await recordPlaybackAccess(result);
        void refreshAfterHeartbeat(queryClient, {
          slug,
          courseId: course.id,
          reason: heartbeat.reason,
        });
        return result;
      },
      refresh: refreshAccess,
    }),
    [course.id, learn, lessonId, queryClient, recordPlaybackAccess, refreshAccess, slug],
  );
  // The transcript is not suspended on: a lesson must stay watchable when its transcript fails
  // to load. A11 says the refusal does not stop playback, so this query is allowed to be absent.
  const transcriptQuery = useQuery({
    ...learn.lesson(lessonId, language),
    enabled: query.mode !== 'off',
  });
  const panelState =
    query.mode === 'off'
      ? query.panel === 'hidden'
        ? null
        : { kind: query.panel }
      : query.mode === 'exact' && query.pending
        ? { kind: 'loading' as const }
        : transcriptPanelState({
            language,
            data: transcriptQuery.data,
            isPending: transcriptQuery.isPending,
            isError: transcriptQuery.isError,
            onRetry: () => void transcriptQuery.refetch(),
          });
  const transcript = panelState?.kind === 'transcript' ? panelState.transcript : undefined;
  const captionsLoaded = lesson.videoState === 'ready' && captionRecord?.mount === mount;
  // The document body is additive and not suspended on either: a reader failure must not stop the
  // lesson, and an absent publication returns an empty document that renders as nothing.
  const documentQuery = useQuery(learn.lessonDocument(lessonId));
  const lessonDocument = documentQuery.data;
  const showEmptyMaterials =
    lesson.videoState !== 'ready' &&
    documentQuery.isSuccess &&
    !hasRenderableSections(documentQuery.data);
  const discussionQuery = useInfiniteQuery({
    ...learn.discussion.lesson(lessonId, viewerId),
    enabled: contributionRefusal !== 'course',
  });
  const ownReview = useQuery(learn.ownReview(course.id, viewerId));
  const canReadReviews =
    viewer.role === 'admin' ||
    canConsumeAsMember ||
    (checkOwner && ownershipKnown && ownership.data === true);
  const showPublicReviews = !canReadReviews && membershipKnown && (!checkOwner || ownershipKnown);
  const reviewAccessError =
    !canReadReviews && (membership.isError || (checkOwner && ownership.isError));
  const reviewsQuery = useInfiniteQuery({
    ...learn.reviews(course.id, viewerId, refreshAccess),
    enabled: canReadReviews,
  });
  const putReview = useMutation(
    learn.putReview(queryClient, acknowledgedDeletions, viewerId, course.id),
  );
  const deleteReview = useMutation(
    learn.deleteReview(queryClient, acknowledgedDeletions, viewerId, course.id),
  );
  const pendingReviews = useMutationState({
    filters: {
      mutationKey: reviewMutationKey(viewerId, course.id),
      exact: true,
      status: 'pending',
    },
  });
  const ownKey = ownReviewQueryKey(course.id, viewerId);
  const reviewAcknowledgement = acknowledgedDeletions.has(ownKey, removedOwnReviewKey(course.id))
    ? 'deleted'
    : acknowledgedDeletions.has(ownKey, savedOwnReviewKey(course.id))
      ? 'saved'
      : undefined;
  const loadMoreReviews = () => {
    if (reviewsQuery.fetchStatus !== 'idle' || reviewsQuery.isRefetchError) return;
    void reviewsQuery.fetchNextPage({ cancelRefetch: false });
  };
  const publishDiscussion = useMutation(learn.discussion.publish(queryClient));
  const reportDiscussion = useMutation(learn.discussion.report(queryClient));
  const pendingComments = useMutationState({
    filters: { mutationKey: ['comment'], status: 'pending' },
    select: (mutation) => mutation.options.mutationKey?.[1],
  });
  useSyncExternalStore(
    acknowledgedDeletions.subscribe,
    acknowledgedDeletions.getSnapshot,
    acknowledgedDeletions.getSnapshot,
  );
  const { data: discussionData } = discussionQuery;
  const discussionPage = useMemo<DiscussionPage | undefined>(
    () =>
      discussionData && {
        threads: discussionData.pages.flatMap((page) => page.threads),
        nextCursor: discussionData.pages.at(-1)?.nextCursor ?? null,
      },
    [discussionData],
  );
  const key = lessonDiscussionQueryKey(lessonId, viewerId);
  const commentIsRemoved = (id: string) => acknowledgedDeletions.has(key, removedCommentKey(id));
  const loadMoreDiscussion = () => {
    if (discussionQuery.fetchStatus !== 'idle' || discussionQuery.isRefetchError) return;
    return discussionQuery.fetchNextPage({ cancelRefetch: false });
  };
  const captions = useMemo(
    () => (!captionsLoaded || transcript === undefined ? undefined : toWebVTT(transcript.segments)),
    [transcript, captionsLoaded],
  );
  // "Up Next" only when the following lesson is actually playable for this viewer: a locked lesson
  // would autoplay into a paywall, a non-ready one into an empty state. Those gates are the server's
  // facts (locked/videoState), read here, never re-derived — the domain helper only orders the tree.
  const upcoming = nextLesson(course, lessonId);
  const playableNext =
    upcoming !== null && !upcoming.locked && upcoming.videoState === 'ready' ? upcoming : null;
  const onPlayNext = useCallback(() => {
    if (playableNext === null) return;
    void navigate({ to: '/learn/$', params: { _splat: `${course.slug}/${playableNext.id}` } });
  }, [navigate, course.slug, playableNext]);
  const [playbackChannel, setPlaybackChannel] = useState<{
    mount: symbol;
    positionMs: number;
    seek: ((positionMs: number) => void) | null;
  }>({ mount, ...emptyPlaybackChannel });
  const channel =
    playbackChannel.mount === mount && !emailGated && lesson.videoState === 'ready'
      ? playbackChannel
      : emptyPlaybackChannel;
  if (playbackChannel.mount !== mount) setPlaybackChannel({ mount, ...emptyPlaybackChannel });
  const onPlaybackChannel = useCallback(
    (next: { positionMs: number; seek: ((positionMs: number) => void) | null }) => {
      setPlaybackChannel((current) =>
        current.mount !== mount ||
        (current.positionMs === next.positionMs && current.seek === next.seek)
          ? current
          : { mount, ...next },
      );
    },
    [mount],
  );
  const discussionError: DiscussionErrorCode | undefined =
    discussionQuery.error instanceof DiscussionQueryError
      ? discussionQuery.error.code
      : discussionQuery.error == null
        ? undefined
        : 'dependency_unavailable';
  return (
    <CourseLearningView
      course={course}
      lesson={lesson}
      buying={startPurchase.isPending}
      buyError={
        startPurchase.error instanceof PurchaseQueryError
          ? startPurchase.error.code
          : startPurchase.error === null
            ? undefined
            : 'dependency_unavailable'
      }
      onBuy={() =>
        startPurchase.mutate(
          { courseId: course.id },
          {
            onSuccess: (order) =>
              void navigate({
                to: '/orders/$orderId',
                params: { orderId: order.id },
                search: { course: course.slug },
              }),
          },
        )
      }
    >
      {emailGated ? (
        <EmailVerificationGate
          isPending={resendVerification.isPending}
          onResend={() => resendVerification.resend()}
          result={<ResendResult outcome={resendVerification.outcome} />}
        />
      ) : (
        <LessonPlayer
          // Keyed by lesson so advancing (autoplay or the outline) remounts a clean player rather
          // than feeding a new lesson into state and refs seeded from the previous one.
          key={`player:${lessonId}`}
          mount={mount}
          lesson={lesson}
          actions={actions}
          createMedia={learn.createMedia}
          {...(captions === undefined || language === undefined
            ? {}
            : { captions, captionsLanguage: language })}
          onPlaybackChannel={onPlaybackChannel}
          onCaptionSelection={onCaptionSelection}
          captionsNoneForTrack={panelState?.kind === 'none-for-track'}
          {...(playableNext === null
            ? {}
            : {
                nextLesson: { id: playableNext.id, title: playableNext.title },
                onPlayNext,
              })}
        />
      )}
      {lessonDocument === undefined ? null : (
        <LessonDocumentView document={lessonDocument} showHeading />
      )}
      {showEmptyMaterials ? (
        <section className="lesson-materials-empty" aria-labelledby="lesson-materials-heading">
          <h2 id="lesson-materials-heading">{t('learn.document.region')}</h2>
          <p>{t('learn.document.preparing')}</p>
        </section>
      ) : null}
      {panelState === null ? null : (
        <TranscriptPanel
          key={language ?? 'none'}
          state={panelState}
          positionMs={channel.positionMs}
          {...(channel.seek === null ? {} : { onSeek: channel.seek })}
        />
      )}
      {contributionRefusal !== null && (
        <output className="notice">
          {contributionRefusal === 'email' ? (
            <>
              {t('learn.contributionsNeedVerifiedEmail')}{' '}
              <Link href="/verify-email">{t('verify.resendLink')}</Link>
            </>
          ) : (
            t('learn.contributionsUnavailable')
          )}
        </output>
      )}
      {contributionRefusal !== 'course' && (
        <DiscussionPanel
          key={lessonId}
          emailUnverified={contributionRefusal === 'email'}
          page={discussionPage}
          {...(discussionError === undefined ? {} : { error: discussionError })}
          isLoading={discussionQuery.isPending}
          isRefreshing={
            discussionQuery.fetchStatus !== 'idle' && !discussionQuery.isFetchingNextPage
          }
          isRefreshError={discussionQuery.isRefetchError}
          isNextPageError={discussionQuery.isFetchNextPageError}
          paginationPending={
            discussionQuery.fetchStatus !== 'idle' || discussionQuery.isRefetchError
          }
          onRetry={() => discussionQuery.refetch()}
          {...(discussionQuery.hasNextPage ? { onLoadMore: loadMoreDiscussion } : {})}
          positionMs={channel.positionMs}
          {...(channel.seek === null ? {} : { onSeek: channel.seek })}
          isCommentRemoved={commentIsRemoved}
          isCommentPending={(id) => pendingComments.includes(id)}
          onPublish={(input) => publishDiscussion.mutateAsync({ lessonId, viewerId, input })}
          onUpdate={(commentId, body) =>
            runDiscussionMutation(queryClient, commentId, () =>
              queryClient
                .getMutationCache()
                .build(queryClient, learn.discussion.update(queryClient, commentId))
                .execute({ lessonId, viewerId, input: { commentId, body } }),
            )
          }
          onRemove={(commentId) =>
            runDiscussionMutation(queryClient, commentId, () =>
              queryClient
                .getMutationCache()
                .build(
                  queryClient,
                  learn.discussion.remove(queryClient, acknowledgedDeletions, commentId),
                )
                .execute({ lessonId, viewerId }),
            )
          }
          onReport={(commentId) => reportDiscussion.mutateAsync({ lessonId, viewerId, commentId })}
        />
      )}
      <ReviewBlock
        canWrite={contributionRefusal === null}
        key={JSON.stringify(['reviews', lessonId, viewerId])}
        own={ownReview.data}
        ownError={ownReview.isError}
        acknowledgement={reviewAcknowledgement}
        writePending={pendingReviews.length > 0}
        onRetryOwn={() => void ownReview.refetch()}
        publicReviewsSlug={showPublicReviews ? course.slug : undefined}
        reviews={
          canReadReviews
            ? visibleLearningReviews(reviewsQuery.data, ownReview.data?.review?.id)
            : undefined
        }
        reviewsError={
          reviewAccessError ||
          (canReadReviews && reviewsQuery.isError && reviewsQuery.data === undefined)
        }
        reviewsRefreshError={canReadReviews && reviewsQuery.isRefetchError}
        hasMore={canReadReviews && reviewsQuery.hasNextPage}
        loadingMore={reviewsQuery.isFetchingNextPage}
        paginationPending={reviewsQuery.fetchStatus !== 'idle' || reviewsQuery.isRefetchError}
        nextPageError={reviewsQuery.isFetchNextPageError}
        onMore={loadMoreReviews}
        onRetry={() => {
          if (canReadReviews) void reviewsQuery.refetch();
          if (membership.isError) void membership.refetch();
          if (checkOwner && ownership.isError) void ownership.refetch();
        }}
        onRetryMore={loadMoreReviews}
        onSave={(stars, body) =>
          runReviewMutation(queryClient, viewerId, course.id, () =>
            putReview.mutateAsync({ stars, body }),
          )
        }
        onDelete={() =>
          runReviewMutation(queryClient, viewerId, course.id, () => deleteReview.mutateAsync())
        }
      />
    </CourseLearningView>
  );
}

declare module '@tanstack/history' {
  interface HistoryState {
    /** The one-use token of a course-entry redirect of `/learn/<slug>` (C3b). */
    learningContinueRead?: string;
  }
}
