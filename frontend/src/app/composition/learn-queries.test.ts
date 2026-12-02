import { MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';
import { expect, test } from '@rstest/core';
import { createAcknowledgedDeletions } from './acknowledged-deletions';
import type { LearningCourse, PlaybackResult } from '../../modules/playback';
import { createApiCourseRepository, type CourseRepository } from '../../modules/catalog';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { apiOrigin } from '../../adapters/api/api-origin';
import type { PlaybackRepository } from '../../modules/playback';
import {
  createContinueReads,
  createLearnQueries,
  learningCourseQueryKey,
  refreshAfterHeartbeat,
  ownReviewQueryKey,
  removedOwnReviewKey,
  learningReviewsQueryKey,
  reviewMutationKey,
  runReviewMutation,
  visibleLearningReviews,
} from './learn-queries';

// This test reads only the learning course; the review side of the course repository is unused here.
const unusedCourses: CourseRepository = {
  listPublished: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  getPublished: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  listReviews: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  reportReview: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  ownReview: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  putReview: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  deleteReview: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  listLearningReviews: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
};

const course: LearningCourse = {
  id: '10000000-0000-4000-8000-000000000001',
  slug: 'go-basics',
  title: 'Go basics',
  summary: 'Practice',
  description: 'Learn Go.',
  status: 'published',
  updatedAt: '2026-09-01T00:00:00Z',
  price: null,
  continueLessonId: null,
  modules: [],
};

function repository(read: () => Promise<PlaybackResult<LearningCourse>>): PlaybackRepository {
  return {
    getCourse: read,
    play: async () => ({ ok: false, error: { code: 'lesson_not_found' } }),
    heartbeat: async () => ({ ok: false, error: { code: 'playback_session_expired' } }),
  };
}

test('uses one learning-course key and lets Query deduplicate concurrent route reads', async () => {
  let reads = 0;
  const learn = createLearnQueries(
    repository(async () => {
      reads += 1;
      return { ok: true, value: course };
    }),
    unusedCourses,
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const query = learn.course(course.slug);

  expect(query.queryKey).toEqual(learningCourseQueryKey(course.slug));
  const [first, second] = await Promise.all([
    client.fetchQuery(query),
    client.fetchQuery(learn.course(course.slug)),
  ]);
  expect(first).toBe(course);
  expect(second).toBe(course);
  expect(reads).toBe(1);
});

test('a review write or delete refreshes both the own review and the learning list', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidated: unknown[] = [];
  const deletions = createAcknowledgedDeletions(client);
  const viewerId = 'reviewer';
  const original = client.invalidateQueries.bind(client);
  client.invalidateQueries = (filters, options) => {
    expect(
      deletions.has(ownReviewQueryKey(course.id, viewerId), removedOwnReviewKey(course.id)),
    ).toBe(true);
    invalidated.push(filters?.queryKey);
    return original(filters, options);
  };
  const ok = async () => ({ ok: true as const, value: undefined });
  const learn = createLearnQueries(
    repository(async () => ({ ok: true, value: course })),
    { ...unusedCourses, deleteReview: ok },
  );
  await new MutationObserver(
    client,
    learn.deleteReview(client, deletions, viewerId, course.id),
  ).mutate(undefined);
  expect(invalidated).toEqual([
    ['learn', 'review', '10000000-0000-4000-8000-000000000001'],
    ['learn', 'reviews', '10000000-0000-4000-8000-000000000001'],
    ['learn', 'course'],
    ['catalog'],
    ['course'],
  ]);
});

test.each([
  ['nav', true],
  ['ended', true],
  ['tick', false],
  ['pause', false],
  ['seek', false],
  ['hide', false],
] as const)(
  'C3b a %s heartbeat refreshes the course and review eligibility: %s',
  async (reason, refresh) => {
    const client = new QueryClient();
    client.setQueryData(learningCourseQueryKey('go'), { slug: 'go' });
    client.setQueryData(['learn', 'review', 'course-1', 'user-1'], {
      eligibility: 'review_not_started',
    });
    client.setQueryData(learningCourseQueryKey('other'), { slug: 'other' });
    await refreshAfterHeartbeat(client, { slug: 'go', courseId: 'course-1', reason });
    expect(client.getQueryState(learningCourseQueryKey('go'))?.isInvalidated).toBe(refresh);
    expect(client.getQueryState(['learn', 'review', 'course-1', 'user-1'])?.isInvalidated).toBe(
      refresh,
    );
    // Another course is not touched.
    expect(client.getQueryState(learningCourseQueryKey('other'))?.isInvalidated).toBe(false);
  },
);

test('C3b a continue-redirect token is taken once, and only by its target', () => {
  const tokens = createContinueReads();
  const token = tokens.issue('/learn/go/lesson-1');
  expect(tokens.take(undefined, '/learn/go/lesson-1')).toBe(false);
  expect(tokens.take('not-issued', '/learn/go/lesson-1')).toBe(false);
  expect(tokens.take(token, '/learn/go/lesson-2')).toBe(false);
  expect(tokens.take(token, '/learn/go/lesson-1')).toBe(true);
  // A Back to the same history entry brings the same token again: it no longer counts.
  expect(tokens.take(token, '/learn/go/lesson-1')).toBe(false);
});

test('C3b a navigation towards another address retires the token; one to its target keeps it', () => {
  const tokens = createContinueReads();
  const token = tokens.issue('/learn/go/lesson-1');
  tokens.retainFor('/learn/go/lesson-1');
  expect(tokens.take(token, '/learn/go/lesson-1')).toBe(true);
  const left = tokens.issue('/learn/go/lesson-1');
  tokens.retainFor('/courses');
  expect(tokens.take(left, '/learn/go/lesson-1')).toBe(false);
});

const storedReview = {
  id: '75000000-0000-4000-8000-000000000001',
  authorDisplayName: 'Ada',
  stars: 4,
  body: 'A course review stored by the server',
  completedLessons: 1,
  totalLessons: 2,
  percent: 50,
  createdAt: '2026-10-01T09:00:00Z',
  editedAt: null,
};

test('LD-15 prefers explicit ownership and applies the ID fallback only to legacy rows', () => {
  const items = [
    { ...storedReview, id: 'new-own-id', isOwn: true },
    { ...storedReview, id: 'known-legacy-id' },
    { ...storedReview, id: 'unknown-legacy-id' },
    { ...storedReview, id: 'explicitly-other', isOwn: false },
  ];
  const visible = (ownId?: string) =>
    visibleLearningReviews(
      { pages: [{ rating: null, items, nextCursor: null }], pageParams: [undefined] },
      ownId,
    )?.items.map(({ id }) => id);
  expect(visible()).toEqual(['known-legacy-id', 'unknown-legacy-id', 'explicitly-other']);
  expect(visible('known-legacy-id')).toEqual(['unknown-legacy-id', 'explicitly-other']);
  expect(visible('explicitly-other')).toContain('explicitly-other');
});

test('LD-15 isolates warm list results by viewer and own results by kind', async () => {
  let owner = 'A';
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const learn = createLearnQueries(
    repository(async () => ({ ok: true, value: course })),
    {
      ...unusedCourses,
      ownReview: async () => ({ ok: true, value: { review: storedReview, eligibility: 'ok' } }),
      listLearningReviews: async () => ({
        ok: true,
        value: {
          rating: null,
          items: [{ ...storedReview, isOwn: owner === 'A' }],
          nextCursor: null,
        },
      }),
    },
  );
  await Promise.all([
    client.fetchQuery(learn.ownReview(course.id, 'A')),
    client.fetchInfiniteQuery(learn.reviews(course.id, 'A')),
  ]);
  owner = 'B';
  await client.fetchInfiniteQuery(learn.reviews(course.id, 'B'));
  expect(client.getQueryData(ownReviewQueryKey(course.id, 'A'))).toMatchObject({
    review: storedReview,
  });
  expect(client.getQueryData(learningReviewsQueryKey(course.id, 'A'))).toMatchObject({
    pages: [{ items: [{ isOwn: true }] }],
  });
  expect(client.getQueryData(learningReviewsQueryKey(course.id, 'B'))).toMatchObject({
    pages: [{ items: [{ isOwn: false }] }],
  });
  client.clear();
});

test('LD-W blocks a second same-scope write synchronously and after remount while another viewer can save', async () => {
  const client = new QueryClient();
  const acknowledgements = createAcknowledgedDeletions(client);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const sent: string[] = [];
  const learn = createLearnQueries(
    repository(async () => ({ ok: true, value: course })),
    {
      ...unusedCourses,
      putReview: async (_courseId, { body }) => {
        sent.push(body);
        if (body === 'first viewer') await held;
        return { ok: true, value: storedReview };
      },
    },
  );
  const save = (viewer: string, body: string) =>
    runReviewMutation(client, viewer, course.id, () =>
      new MutationObserver(
        client,
        learn.putReview(client, acknowledgements, viewer, course.id),
      ).mutate({ body, stars: 4 }),
    );
  const first = save('A', 'first viewer');
  expect(save('A', 'same frame')).toBeUndefined();
  const remounted = new MutationObserver(
    client,
    learn.deleteReview(client, acknowledgements, 'A', course.id),
  );
  expect(
    runReviewMutation(client, 'A', course.id, () => remounted.mutate(undefined)),
  ).toBeUndefined();
  expect(
    client
      .getMutationCache()
      .findAll({ mutationKey: reviewMutationKey('A', course.id), exact: true }),
  ).toHaveLength(1);
  await save('B', 'second viewer');
  expect(sent).toEqual(['first viewer', 'second viewer']);
  expect(client.getQueryData(ownReviewQueryKey(course.id, 'B'))).toBeUndefined();
  release();
  await first;
  expect(
    acknowledgements.has(ownReviewQueryKey(course.id, 'B'), removedOwnReviewKey(course.id)),
  ).toBe(false);
  expect(sent).toEqual(['first viewer', 'second viewer']);
  client.clear();
});

test('LD-W offline PUT and DELETE fail immediately and never retry on reconnect', async () => {
  const sent: string[] = [];
  const url = `${apiOrigin()}/api/v1/learn/courses/${course.id}/review`;
  const offline = ({ request }: { request: Request }) => {
    sent.push(request.method);
    return HttpResponse.error();
  };
  const server = setupServer(http.put(url, offline), http.delete(url, offline));
  const client = new QueryClient();
  const acknowledgements = createAcknowledgedDeletions(client);
  const learn = createLearnQueries(
    repository(async () => ({ ok: true, value: course })),
    createApiCourseRepository(),
  );
  server.listen({ onUnhandledRequest: 'error' });
  client.mount();
  onlineManager.setOnline(false);
  try {
    await expect(
      new MutationObserver(
        client,
        learn.putReview(client, acknowledgements, 'A', course.id),
      ).mutate({ stars: 4, body: storedReview.body }),
    ).rejects.toThrow('dependency_unavailable');
    await expect(
      new MutationObserver(
        client,
        learn.deleteReview(client, acknowledgements, 'A', course.id),
      ).mutate(undefined),
    ).rejects.toThrow('dependency_unavailable');
    expect(
      client
        .getMutationCache()
        .getAll()
        .map(({ state }) => [state.status, state.isPaused]),
    ).toEqual([
      ['error', false],
      ['error', false],
    ]);
    expect(sent).toEqual(['PUT', 'DELETE']);
    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    expect(sent).toEqual(['PUT', 'DELETE']);
  } finally {
    onlineManager.setOnline(true);
    client.unmount();
    client.clear();
    server.close();
  }
});
