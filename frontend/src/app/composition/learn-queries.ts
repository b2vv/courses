import { infiniteQueryOptions, mutationOptions, queryOptions } from '@tanstack/react-query';
import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { LearningReviewPage, PublicReviewPage } from '../../contracts/course';
import type { AcknowledgedDeletions } from './acknowledged-deletions';
import type { CourseRepository } from '../../modules/catalog';
import type { PlaybackErrorCode } from '../../modules/playback';
import type { PlaybackRepository } from '../../modules/playback';
import { CatalogQueryError } from './catalog-queries';

export class LearnQueryError extends Error {
  readonly code: PlaybackErrorCode;
  constructor(code: PlaybackErrorCode) {
    super(code);
    this.name = 'LearnQueryError';
    this.code = code;
  }
}

export function learningCourseQueryKey(slug: string) {
  return ['learn', 'course', slug] as const;
}
/**
 * One-use tokens for the «continue» redirect of `/learn/<slug>` (C3b). The redirect issues one for
 * its target lesson and puts it in history state; that lesson takes it, and only that first take
 * lets the lesson reuse the course read the redirect just made. Held per router (request scoped),
 * in memory only.
 *
 * A token lives only while navigation heads to its target. Every navigation that starts towards
 * another address retires it (`retainFor`, wired to the router's `onBeforeNavigate` in the root
 * layout), including one that is later cancelled. A Back or Forward to the redirect's entry
 * therefore finds no token, whether the chain finished or was interrupted (Codex delta reviews).
 */
export function createContinueReads() {
  const issued = new Map<string, string>();
  return {
    issue(targetPathname: string): string {
      const token = crypto.randomUUID();
      issued.set(token, targetPathname);
      return token;
    },
    take(token: string | undefined, pathname: string): boolean {
      if (token === undefined || issued.get(token) !== pathname) return false;
      return issued.delete(token);
    },
    retainFor(pathname: string): void {
      for (const [token, target] of issued) if (target !== pathname) issued.delete(token);
    },
  };
}

/**
 * Leaving a lesson (`nav`) or finishing it (`ended`) is what moves completion, «continue» and
 * review eligibility. With lesson links moving inside the app (C3b) the next lesson is already
 * mounted and read its course before that last heartbeat landed, so both are refreshed; other
 * heartbeats change only the position, which the next entry reads afresh.
 */
export function refreshAfterHeartbeat(
  client: QueryClient,
  { slug, courseId, reason }: { slug: string; courseId: string; reason: string },
): Promise<unknown> {
  if (reason !== 'nav' && reason !== 'ended') return Promise.resolve();
  return Promise.all([
    client.invalidateQueries({ queryKey: learningCourseQueryKey(slug), exact: true }),
    client.invalidateQueries({ queryKey: ['learn', 'review', courseId] }),
  ]);
}
export function ownReviewQueryKey(courseId: string, userId: string) {
  return ['learn', 'review', courseId, userId] as const;
}
const learningReviewsPrefix = (courseId: string) => ['learn', 'reviews', courseId] as const;

export function learningReviewsQueryKey(courseId: string, viewerId: string) {
  return [...learningReviewsPrefix(courseId), viewerId] as const;
}

export function visibleLearningReviews(
  data: InfiniteData<LearningReviewPage> | undefined,
  ownReviewId: string | undefined,
): PublicReviewPage | undefined {
  return (
    data && {
      rating: data.pages[0]?.rating ?? null,
      items: data.pages.flatMap((page) =>
        page.items.filter((review) => !(review.isOwn ?? review.id === ownReviewId)),
      ),
      nextCursor: data.pages.at(-1)?.nextCursor ?? null,
    }
  );
}

export const reviewMutationKey = (viewerId: string, courseId: string) =>
  ['review', viewerId, courseId] as const;

export const removedOwnReviewKey = (courseId: string) => `ownReview:${courseId}`;
export const savedOwnReviewKey = (courseId: string) => `savedReview:${courseId}`;

export function runReviewMutation<T>(
  client: QueryClient,
  viewerId: string,
  courseId: string,
  action: () => Promise<T>,
): Promise<T> | undefined {
  if (client.isMutating({ mutationKey: reviewMutationKey(viewerId, courseId), exact: true }) > 0)
    return undefined;
  return action();
}

function reviewWriteOptions(viewerId: string, courseId: string) {
  return {
    mutationKey: reviewMutationKey(viewerId, courseId),
    scope: { id: `review:${viewerId}:${courseId}` },
    networkMode: 'always' as const,
  };
}

function invalidateReviews(client: QueryClient, courseId: string) {
  // List and summary reads run independently of the own-review panel.
  const own = client.invalidateQueries({ queryKey: ['learn', 'review', courseId] });
  const list = { queryKey: learningReviewsPrefix(courseId) };
  // A save can finish while the list's first read is still pending.
  void client.cancelQueries(list);
  void client.invalidateQueries(list);
  void client.invalidateQueries({ queryKey: ['learn', 'course'] });
  void client.invalidateQueries({ queryKey: ['catalog'] });
  void client.invalidateQueries({ queryKey: ['course'] });
  return own;
}

export function createLearnQueries(playback: PlaybackRepository, courses: CourseRepository) {
  return {
    playback,
    continueReads: createContinueReads(),
    course: (slug: string) =>
      queryOptions({
        queryKey: learningCourseQueryKey(slug),
        queryFn: async ({ signal }) => {
          const result = await playback.getCourse(slug, signal);
          if (!result.ok) throw new LearnQueryError(result.error.code);
          return result.value;
        },
      }),
    ownReview: (courseId: string, userId: string) =>
      queryOptions({
        queryKey: ownReviewQueryKey(courseId, userId),
        queryFn: async ({ signal }) => {
          const result = await courses.ownReview(courseId, signal);
          if (!result.ok) throw new LearnQueryError(result.error.code as PlaybackErrorCode);
          return result.value;
        },
      }),
    reviews: (courseId: string, viewerId: string, refreshAccess?: () => Promise<void>) =>
      infiniteQueryOptions({
        queryKey: learningReviewsQueryKey(courseId, viewerId),
        initialPageParam: undefined as string | undefined,
        queryFn: async ({ signal, pageParam }) => {
          const result = await courses.listLearningReviews(courseId, pageParam, signal);
          if (!result.ok) {
            // Resolve stale access before the observer can display a list error.
            if (result.error.code === 'course_forbidden' && !signal.aborted)
              await refreshAccess?.();
            throw new CatalogQueryError(result.error);
          }
          return result.value;
        },
        getNextPageParam: (page) => page.nextCursor ?? undefined,
      }),
    putReview: (
      client: QueryClient,
      acknowledgements: AcknowledgedDeletions,
      viewerId: string,
      courseId: string,
    ) =>
      mutationOptions({
        ...reviewWriteOptions(viewerId, courseId),
        mutationFn: async ({ stars, body }: { stars: number; body: string }) => {
          const result = await courses.putReview(courseId, { stars, body });
          if (!result.ok) throw new LearnQueryError(result.error.code as PlaybackErrorCode);
        },
        onSuccess: () => {
          // A saved panel needs the same fresh-read boundary as an acknowledged deletion.
          acknowledgements.acknowledge(
            ownReviewQueryKey(courseId, viewerId),
            savedOwnReviewKey(courseId),
          );
          return invalidateReviews(client, courseId);
        },
      }),
    deleteReview: (
      client: QueryClient,
      deletions: AcknowledgedDeletions,
      viewerId: string,
      courseId: string,
    ) =>
      mutationOptions({
        ...reviewWriteOptions(viewerId, courseId),
        mutationFn: async () => {
          const result = await courses.deleteReview(courseId);
          if (!result.ok) throw new LearnQueryError(result.error.code as PlaybackErrorCode);
        },
        onSuccess: () => {
          deletions.acknowledge(
            ownReviewQueryKey(courseId, viewerId),
            removedOwnReviewKey(courseId),
          );
          return invalidateReviews(client, courseId);
        },
      }),
  };
}
