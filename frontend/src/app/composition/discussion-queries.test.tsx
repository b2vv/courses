import { expect, rs, test } from '@rstest/core';
import {
  InfiniteQueryObserver,
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useMutation,
} from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DiscussionComment, DiscussionPage, DiscussionResult } from '../../modules/discussion';
import type { DiscussionRepository } from '../../modules/discussion';
import { createAcknowledgedDeletions } from './acknowledged-deletions';
import {
  createDiscussionQueries,
  lessonDiscussionQueryKey,
  removedCommentKey,
  runDiscussionMutation,
} from './discussion-queries';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const lessonId = '30000000-0000-4000-8000-000000000001';

function comment(id: string, body: string): DiscussionComment {
  return {
    id,
    author: { displayName: 'Ada' },
    body,
    positionMs: null,
    createdAt: '2026-09-28T10:00:00Z',
    editedAt: null,
    removed: false,
    canEdit: true,
    canRemove: true,
  };
}

test('refetching loaded discussion pages after publish has no duplicates and shows the new root first', async () => {
  const first = comment('40000000-0000-4000-8000-000000000001', 'first');
  const second = comment('40000000-0000-4000-8000-000000000002', 'second');
  const fresh = comment('40000000-0000-4000-8000-000000000003', 'new');
  let published = false;
  const repository: DiscussionRepository = {
    list: async (_lesson, cursor) => {
      if (cursor === undefined) {
        return {
          ok: true,
          value: {
            threads: [{ root: published ? fresh : first, replies: [] }],
            nextCursor: 'cursor-2',
          },
        };
      }
      return {
        ok: true,
        value: {
          threads: [{ root: published ? first : second, replies: [] }],
          nextCursor: published ? 'cursor-3' : null,
        },
      };
    },
    publish: async () => {
      published = true;
      return { ok: true, value: fresh };
    },
    update: async () => ({ ok: true, value: first }),
    remove: async () => ({ ok: true, value: undefined }),
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const queries = createDiscussionQueries(repository);

  function Probe() {
    const discussion = useInfiniteQuery(queries.lesson(lessonId, 'viewer'));
    const publish = useMutation(queries.publish(client));
    const ids =
      discussion.data?.pages.flatMap((page) => page.threads.map((thread) => thread.root.id)) ?? [];
    return (
      <>
        <output data-testid="ids">{ids.join(',')}</output>
        {discussion.hasNextPage ? (
          <button type="button" onClick={() => void discussion.fetchNextPage()}>
            next
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => publish.mutate({ lessonId, viewerId: 'viewer', input: { body: 'new' } })}
        >
          publish
        </button>
      </>
    );
  }

  render(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('ids').textContent).toContain(first.id));
  await userEvent.click(screen.getByRole('button', { name: 'next' }));
  await waitFor(() => expect(screen.getByTestId('ids').textContent).toContain(second.id));

  await userEvent.click(screen.getByRole('button', { name: 'publish' }));
  await waitFor(() =>
    expect(screen.getByTestId('ids').textContent?.startsWith(fresh.id)).toBe(true),
  );
  const ids = screen.getByTestId('ids').textContent?.split(',').filter(Boolean) ?? [];
  expect(new Set(ids).size).toBe(ids.length);
});

const viewer = { lessonId, viewerId: 'viewer-a' };
const initialComment = comment('comment-1', 'Original');
const listPage = (root = initialComment) => ({
  threads: [{ root, replies: [] }],
  nextCursor: null,
});

function setup(overrides: Partial<DiscussionRepository> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const overlay = createAcknowledgedDeletions(client);
  const queries = createDiscussionQueries({
    list: async () => ({ ok: true, value: listPage() }),
    publish: async () => ({ ok: true, value: initialComment }),
    update: async () => ({ ok: true, value: initialComment }),
    remove: async () => ({ ok: true, value: undefined }),
    ...overrides,
  });
  return { client, overlay, queries };
}

test('LD-W blocks synchronous duplicate and later remounted handlers before creating a scoped mutation', async () => {
  const response = deferred<DiscussionResult<DiscussionComment>>();
  const { client, overlay, queries } = setup({ update: () => response.promise });
  const cache = client.getMutationCache();
  const id = initialComment.id;
  const update = () =>
    runDiscussionMutation(client, id, () =>
      cache.build(client, queries.update(client, id)).execute({
        ...viewer,
        input: { commentId: id, body: 'Edited' },
      }),
    );
  const mountRemoveHandler = () => () =>
    runDiscussionMutation(client, id, () =>
      cache.build(client, queries.remove(client, overlay, id)).execute(viewer),
    );
  const first = update();
  expect(update()).toBeUndefined();
  expect(mountRemoveHandler()()).toBeUndefined();
  await Promise.resolve();
  expect(mountRemoveHandler()()).toBeUndefined();
  expect(cache.getAll().map(({ state }) => state.isPaused)).toEqual([false]);
  response.resolve({ ok: true, value: { ...initialComment, body: 'Edited' } });
  await first;
  await mountRemoveHandler()();
  expect(cache.getAll()).toHaveLength(2);
  client.clear();
});

test('LD-V a late PATCH updates only the captured viewer even while the active viewer GET is held', async () => {
  const patch = deferred<DiscussionResult<DiscussionComment>>();
  const refresh = deferred<DiscussionResult<DiscussionPage>>();
  const bComment = { ...initialComment, canEdit: false, canRemove: false };
  let reads = 0;
  const { client, queries } = setup({
    update: () => patch.promise,
    list: async () => (++reads === 1 ? { ok: true, value: listPage(bComment) } : refresh.promise),
  });
  const aKey = lessonDiscussionQueryKey(lessonId, viewer.viewerId);
  const bOptions = queries.lesson(lessonId, 'viewer-b');
  client.setQueryData(aKey, { pages: [listPage()], pageParams: [undefined] });
  const updating = client
    .getMutationCache()
    .build(client, queries.update(client, initialComment.id))
    .execute({ ...viewer, input: { commentId: initialComment.id, body: 'Late edit' } });
  const observer = new InfiniteQueryObserver(client, bOptions);
  const unsubscribe = observer.subscribe(() => {});
  try {
    await waitFor(() => expect(observer.getCurrentResult().isSuccess).toBe(true));
    const edited = { ...initialComment, body: 'Late edit' };
    patch.resolve({ ok: true, value: edited });
    await waitFor(() => expect(reads).toBe(2));
    expect(client.getQueryData(bOptions.queryKey)).toEqual({
      pages: [listPage(bComment)],
      pageParams: [undefined],
    });
    expect(client.getQueryData(aKey)).toEqual({
      pages: [listPage(edited)],
      pageParams: [undefined],
    });
    refresh.resolve({ ok: true, value: listPage({ ...bComment, body: edited.body }) });
    await updating;
  } finally {
    unsubscribe();
    client.clear();
  }
});

test('LD-O DELETE registers the overlay before its first refetch and never writes list data', async () => {
  const other = comment('comment-2', 'Other');
  const editedOther = { ...other, body: 'Edited while delete was overlaid' };
  let reads = 0;
  let overlayAtRefresh = false;
  const key = lessonDiscussionQueryKey(lessonId, viewer.viewerId);
  const deletion = removedCommentKey(initialComment.id);
  const { client, queries, overlay } = setup({
    update: async () => ({ ok: true, value: editedOther }),
    list: async () => {
      if (++reads === 1)
        return {
          ok: true,
          value: {
            threads: [
              { root: initialComment, replies: [] },
              { root: other, replies: [] },
            ],
            nextCursor: null,
          },
        };
      overlayAtRefresh = overlay.has(key, deletion);
      return { ok: false, error: { code: 'dependency_unavailable' } };
    },
  });
  const observer = new InfiniteQueryObserver(client, queries.lesson(lessonId, viewer.viewerId));
  const unsubscribe = observer.subscribe(() => {});
  try {
    await waitFor(() => expect(observer.getCurrentResult().isSuccess).toBe(true));
    const original = client.getQueryData(key);
    await client
      .getMutationCache()
      .build(client, queries.remove(client, overlay, initialComment.id))
      .execute(viewer);
    expect(overlayAtRefresh).toBe(true);
    expect(overlay.has(key, deletion)).toBe(true);
    expect(client.getQueryData(key)).toBe(original);
    expect(observer.getCurrentResult().isRefetchError).toBe(true);
    await client
      .getMutationCache()
      .build(client, queries.update(client, other.id))
      .execute({
        ...viewer,
        input: { commentId: other.id, body: editedOther.body },
      });
    expect(overlay.has(key, deletion)).toBe(true);
    expect(observer.getCurrentResult().isRefetchError).toBe(true);
    expect(observer.getCurrentResult().data?.pages[0]?.threads[1]?.root).toEqual(editedOther);
  } finally {
    unsubscribe();
    client.clear();
  }
});

test('LD-O only a complete later server read clears an overlay, independent of clock time', async () => {
  const existing = deferred<DiscussionResult<DiscussionPage>>();
  const key = lessonDiscussionQueryKey(lessonId, viewer.viewerId);
  const deletion = removedCommentKey(initialComment.id);
  let phase = 'existing';
  const { client, queries, overlay } = setup({
    list: async (_lesson, cursor) => {
      if (phase === 'existing') return existing.promise;
      if (phase === 'broken' && cursor !== undefined)
        return { ok: false, error: { code: 'dependency_unavailable' } };
      return {
        ok: true,
        value: { ...listPage(), nextCursor: cursor === undefined ? 'more' : null },
      };
    },
  });
  const options = queries.lesson(lessonId, viewer.viewerId);
  const clock = rs.spyOn(Date, 'now').mockReturnValue(1760000000000);
  try {
    const original = client.fetchInfiniteQuery(options);
    overlay.acknowledge(key, deletion);
    expect(overlay.has(lessonDiscussionQueryKey(lessonId, 'viewer-b'), deletion)).toBe(false);
    existing.resolve({ ok: true, value: { ...listPage(), nextCursor: 'more' } });
    await original;
    expect(overlay.has(key, deletion)).toBe(true);
    client.setQueryData(key, { pages: [listPage(), listPage()], pageParams: [undefined, 'more'] });
    expect(overlay.has(key, deletion)).toBe(true);
    phase = 'broken';
    await expect(client.fetchInfiniteQuery(options)).rejects.toThrow('dependency_unavailable');
    expect(overlay.has(key, deletion)).toBe(true);
    phase = 'success';
    await client.fetchInfiniteQuery(options);
    expect(overlay.has(key, deletion)).toBe(false);
  } finally {
    clock.mockRestore();
    client.clear();
  }
});

test('LD-O keeps the overlay when a mounted multi-page read is canceled before its last page commits', async () => {
  const secondPage = deferred<DiscussionResult<DiscussionPage>>();
  const started = deferred<void>();
  const first = { ...listPage(), nextCursor: 'more' };
  const second = listPage(comment('comment-2', 'Older'));
  let hold = true;
  const { client, queries, overlay } = setup({
    list: async (_lesson, cursor) => {
      if (cursor === undefined) return { ok: true, value: first };
      if (!hold) return { ok: true, value: second };
      started.resolve();
      return secondPage.promise;
    },
  });
  const options = queries.lesson(lessonId, viewer.viewerId);
  const key = options.queryKey;
  const deletion = removedCommentKey(initialComment.id);
  client.setQueryData(key, { pages: [first, second], pageParams: [undefined, 'more'] });
  overlay.acknowledge(key, deletion);
  const observer = new InfiniteQueryObserver(client, options);
  const leave = observer.subscribe(() => {});
  let leaveAgain = () => {};
  try {
    await started.promise;
    // The first page was fetched, but leaving removes the last observer before the second commits.
    leave();
    expect(overlay.has(key, deletion)).toBe(true);
    expect(client.getQueryState(key)?.fetchStatus).toBe('idle');
    leaveAgain = new InfiniteQueryObserver(client, options).subscribe(() => {});
    expect(overlay.has(key, deletion)).toBe(true);
    hold = false;
    secondPage.resolve({ ok: true, value: second });
    await waitFor(() => expect(overlay.has(key, deletion)).toBe(false));
  } finally {
    leave();
    leaveAgain();
    client.clear();
  }
});
