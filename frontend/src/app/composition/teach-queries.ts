import { infiniteQueryOptions, mutationOptions } from '@tanstack/react-query';
import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type {
  DismissReportsInput,
  LearnerFilters,
  LearnerScope,
  ModerationQueuePage,
  TeachErrorCode,
  TeachRepository,
  TeachResult,
} from '../../modules/teach';

export function teachCourseCommentsQueryKey(courseId: string) {
  return ['teach', 'comments', courseId] as const;
}
export function teachModerationQueueQueryKey(courseId: string) {
  return ['teach', 'moderation', courseId] as const;
}
export function teachLearnersQueryKey(scope: LearnerScope, filters: LearnerFilters) {
  return ['teach', 'learners', scope, filters] as const;
}
export class TeachQueryError extends Error {
  readonly code: TeachErrorCode;
  constructor(code: TeachErrorCode) {
    super(code);
    this.name = 'TeachQueryError';
    this.code = code;
  }
}
function unwrap<T>(result: TeachResult<T>): T {
  if (!result.ok) throw new TeachQueryError(result.error.code);
  return result.value;
}
export function createTeachQueries(teach: TeachRepository) {
  const invalidateWorkspace = async (
    client: QueryClient,
    target?: { courseId: string; kind: 'comment' | 'review'; id: string },
  ) => {
    const key = target && teachModerationQueueQueryKey(target.courseId);
    const queue = key && client.getQueryCache().find({ queryKey: key });
    const containsTarget = () =>
      target &&
      key &&
      client
        .getQueryData<InfiniteData<ModerationQueuePage>>(key)
        ?.pages.some((page) =>
          page.items.some(
            (item) =>
              item.kind === target.kind && (item.comment?.id ?? item.review?.id) === target.id,
          ),
        );
    const updates = queue?.state.dataUpdateCount ?? 0;
    const wasPresent = queue?.isActive() && containsTarget();
    const previousFetch = queue?.promise;
    const refreshing = client.invalidateQueries({ queryKey: ['teach', 'moderation'] });
    // Invalidation starts its refetch synchronously. A superseding fetch rejects this promise.
    const removed =
      queue &&
      wasPresent &&
      queue.state.fetchStatus === 'fetching' &&
      queue.promise !== previousFetch
        ? queue.promise?.then(
            () => true,
            () => false,
          )
        : undefined;
    await refreshing;
    const removedByRefresh =
      (await removed) === true && queue?.state.dataUpdateCount === updates + 1 && !containsTarget();
    await client.invalidateQueries({ queryKey: ['teach', 'comments'] });
    await client.invalidateQueries({ queryKey: ['learn', 'discussion'] });
    return removedByRefresh;
  };
  return {
    teach,
    learners: (scope: LearnerScope, filters: LearnerFilters) =>
      infiniteQueryOptions({
        queryKey: teachLearnersQueryKey(scope, filters),
        initialPageParam: undefined as string | undefined,
        queryFn: ({ signal, pageParam }) =>
          teach.listLearners(scope, filters, pageParam, signal).then(unwrap),
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      }),
    courseComments: (courseId: string) =>
      infiniteQueryOptions({
        queryKey: teachCourseCommentsQueryKey(courseId),
        initialPageParam: undefined as string | undefined,
        queryFn: ({ signal, pageParam }) =>
          teach.listCourseComments(courseId, pageParam, signal).then(unwrap),
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      }),
    moderationQueue: (courseId: string) =>
      infiniteQueryOptions({
        queryKey: teachModerationQueueQueryKey(courseId),
        initialPageParam: undefined as string | undefined,
        queryFn: ({ signal, pageParam }) =>
          teach.listModerationQueue(courseId, pageParam, signal).then(unwrap),
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      }),
    dismiss: (client: QueryClient, courseId: string) =>
      mutationOptions({
        mutationFn: async ({
          commentId,
          input,
        }: {
          commentId: string;
          input: DismissReportsInput;
        }) => {
          unwrap(await teach.dismissReport(commentId, input));
          return invalidateWorkspace(client, { courseId, kind: 'comment', id: commentId });
        },
      }),
    remove: (client: QueryClient, courseId: string) =>
      mutationOptions({
        mutationFn: async ({ commentId }: { commentId: string }) => {
          unwrap(await teach.removeComment(commentId));
          return invalidateWorkspace(client, { courseId, kind: 'comment', id: commentId });
        },
      }),
    dismissReview: (client: QueryClient, courseId: string) =>
      mutationOptions({
        mutationFn: async ({
          reviewId,
          input,
        }: {
          reviewId: string;
          input: DismissReportsInput;
        }) => {
          const result = await teach.dismissReviewReport(reviewId, input);
          if (result === undefined) throw new TeachQueryError('dependency_unavailable');
          unwrap(result);
          return invalidateWorkspace(client, { courseId, kind: 'review', id: reviewId });
        },
      }),
    removeReview: (client: QueryClient, courseId: string) =>
      mutationOptions({
        mutationFn: async ({
          reviewId,
          input,
        }: {
          reviewId: string;
          input: DismissReportsInput;
        }) => {
          const result = await teach.removeReview(reviewId, input);
          if (result === undefined) throw new TeachQueryError('dependency_unavailable');
          unwrap(result);
          return invalidateWorkspace(client, { courseId, kind: 'review', id: reviewId });
        },
      }),
    blockAuthor: (client: QueryClient) =>
      mutationOptions({
        mutationFn: ({ kind, id }: { kind: 'comment' | 'review'; id: string }) =>
          teach.blockAuthor(kind, id).then(unwrap),
        // Re-read the queue either way: on success so authorBlocked flips, and on a concurrent
        // change (409) so the stale state does not mislead the control (mirrors the roster).
        onSuccess: () => invalidateWorkspace(client),
        onError: (error) =>
          error instanceof TeachQueryError && error.code === 'membership_conflict'
            ? invalidateWorkspace(client)
            : undefined,
      }),
    unblockAuthor: (client: QueryClient) =>
      mutationOptions({
        mutationFn: ({ kind, id }: { kind: 'comment' | 'review'; id: string }) =>
          teach.unblockAuthor(kind, id).then(unwrap),
        onSuccess: () => invalidateWorkspace(client),
        onError: (error) =>
          error instanceof TeachQueryError && error.code === 'membership_conflict'
            ? invalidateWorkspace(client)
            : undefined,
      }),
  };
}
