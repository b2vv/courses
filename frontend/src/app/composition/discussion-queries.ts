import {
  infiniteQueryOptions,
  mutationOptions,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  DiscussionErrorCode,
  DiscussionPage,
  DiscussionRepository,
  DiscussionResult,
  PublishDiscussionInput,
  UpdateDiscussionInput,
} from '../../modules/discussion';
import type { AcknowledgedDeletions } from './acknowledged-deletions';

const discussionPrefix = (lessonId: string) => ['learn', 'discussion', lessonId] as const;

export function lessonDiscussionQueryKey(lessonId: string, viewerId: string) {
  return [...discussionPrefix(lessonId), viewerId] as const;
}

export const commentMutationKey = (id: string) => ['comment', id] as const;
export const removedCommentKey = (id: string) => `comment:${id}`;

export class DiscussionQueryError extends Error {
  readonly code: DiscussionErrorCode;
  constructor(code: DiscussionErrorCode) {
    super(code);
    this.name = 'DiscussionQueryError';
    this.code = code;
  }
}

function unwrap<T>(result: DiscussionResult<T>): T {
  if (!result.ok) throw new DiscussionQueryError(result.error.code);
  return result.value;
}

function invalidate(client: QueryClient, lessonId: string) {
  const filters = { queryKey: discussionPrefix(lessonId) };
  // Cancellation updates query state synchronously. Invalidate in the same turn so pagination
  // and focus handling see the next read start without an intervening idle state.
  void client.cancelQueries(filters);
  return client.invalidateQueries(filters);
}

type ViewerLesson = { lessonId: string; viewerId: string };

export function runDiscussionMutation<T>(
  client: QueryClient,
  commentId: string,
  action: () => Promise<T>,
): Promise<T> | undefined {
  if (client.isMutating({ mutationKey: commentMutationKey(commentId), exact: true }) > 0)
    return undefined;
  return action();
}

export function createDiscussionQueries(discussion: DiscussionRepository) {
  return {
    discussion,
    lesson: (lessonId: string, viewerId: string) =>
      infiniteQueryOptions({
        queryKey: lessonDiscussionQueryKey(lessonId, viewerId),
        initialPageParam: undefined as string | undefined,
        queryFn: async ({ signal, pageParam }) =>
          unwrap(await discussion.list(lessonId, pageParam, signal)),
        getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      }),
    publish: (client: QueryClient) =>
      mutationOptions({
        networkMode: 'always',
        mutationFn: async ({ lessonId, input }: ViewerLesson & { input: PublishDiscussionInput }) =>
          unwrap(await discussion.publish(lessonId, input)),
        onSuccess: (_comment, { lessonId }) => invalidate(client, lessonId),
      }),
    update: (client: QueryClient, commentId: string) =>
      mutationOptions({
        networkMode: 'always',
        mutationKey: commentMutationKey(commentId),
        scope: { id: removedCommentKey(commentId) },
        mutationFn: async ({ input }: ViewerLesson & { input: UpdateDiscussionInput }) =>
          unwrap(await discussion.update(input)),
        onSuccess: (comment, { lessonId, viewerId }) => {
          client.setQueryData<InfiniteData<DiscussionPage>>(
            lessonDiscussionQueryKey(lessonId, viewerId),
            (data) =>
              data && {
                ...data,
                pages: data.pages.map((page) => ({
                  ...page,
                  threads: page.threads.map(({ root, replies }) => ({
                    root: root.id === comment.id ? comment : root,
                    replies: replies.map((reply) => (reply.id === comment.id ? comment : reply)),
                  })),
                })),
              },
          );
          return invalidate(client, lessonId);
        },
      }),
    remove: (client: QueryClient, deletions: AcknowledgedDeletions, commentId: string) =>
      mutationOptions({
        networkMode: 'always',
        mutationKey: commentMutationKey(commentId),
        scope: { id: removedCommentKey(commentId) },
        mutationFn: async (_input: ViewerLesson) => unwrap(await discussion.remove(commentId)),
        onSuccess: (_value, { lessonId, viewerId }) => {
          deletions.acknowledge(
            lessonDiscussionQueryKey(lessonId, viewerId),
            removedCommentKey(commentId),
          );
          return invalidate(client, lessonId);
        },
      }),
    report: (client: QueryClient) =>
      mutationOptions({
        networkMode: 'always',
        mutationFn: async ({ commentId }: ViewerLesson & { commentId: string }) =>
          unwrap(
            discussion.report === undefined
              ? { ok: false, error: { code: 'dependency_unavailable' } }
              : await discussion.report(commentId),
          ),
        onSuccess: (_value, { lessonId }) => invalidate(client, lessonId),
      }),
  };
}
