import { deferred } from '../test/deferred';
import { afterAll, afterEach, beforeAll, describe, expect, it, rs, test } from '@rstest/core';
import {
  focusManager,
  onlineManager,
  queryOptions,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { Profiler, StrictMode } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { apiOrigin } from '../adapters/api/api-origin';
import { createApiSessionRepository } from '../modules/identity';
import { createAuthoring } from '../modules/admin';
import { createAudioTracks, createLessonVideos } from '../modules/media';
import type { AudioTrack, LessonVideo, AudioTrackRepository } from '../modules/media';
import { createUserAdministration } from '../modules/admin';
import { createApiCourseRepository, createCatalog } from '../modules/catalog';
import { createSession } from '../modules/identity';
import { createAdminQueries } from '../app/composition/admin-queries';
import { createAdminUserQueries } from '../app/composition/admin-user-queries';
import { createAdminVideoQueries } from '../app/composition/admin-video-queries';
import { createAdminAudioQueries } from '../app/composition/admin-audio-queries';
import { createCatalogQueries } from '../app/composition/catalog-queries';
import { createSessionQueries, sessionQueryKey } from '../app/composition/identity-queries';
import {
  createLearnQueries,
  learningReviewsQueryKey,
  learningCourseQueryKey,
  refreshAfterHeartbeat,
} from '../app/composition/learn-queries';
import {
  createApiTranscriptRepository,
  createMemoryTranscriptHistory,
} from '../modules/transcript';
import { createDraftQueries } from '../app/composition/admin-draft-queries';
import {
  createAdminDocumentQueries,
  createTeachDocumentQueries,
  createDocumentQueries,
  type DocumentRepository,
  type LessonDocument,
} from '../modules/document';
import {
  lessonTranscriptQueryKey,
  createTranscriptQueries,
} from '../app/composition/transcript-queries';
import { createAcknowledgedDeletions } from '../app/composition/acknowledged-deletions';
import {
  createDiscussionQueries,
  lessonDiscussionQueryKey,
} from '../app/composition/discussion-queries';
import { createTeachQueries, teachModerationQueueQueryKey } from '../app/composition/teach-queries';
import { parseUrlSearch, stringifyUrlSearch } from '../app/router/url-search';
import type { ModerationQueueItem } from '../modules/teach';
import { createPurchaseQueries } from '../app/composition/purchase-queries';
import {
  createEnrollmentQueries,
  enrollmentMembershipQueryKey,
  enrollmentRosterQueryKey,
} from '../app/composition/enrollment-queries';
import { AuthoringQueryError } from '../app/composition/admin-queries';
import type { EnrollmentRepository } from '../modules/enrollment';
import { createAdminGrantQueries } from '../app/composition/admin-grant-queries';
import { createAdminStatsQueries } from '../app/composition/admin-stats-queries';
import type { PurchaseRepository } from '../modules/purchase';
import type { TeachRepository } from '../modules/teach';
import type { TranscriptRepository } from '../modules/transcript';
import {
  createApiDiscussionRepository,
  type DiscussionPage,
  type DiscussionRepository,
} from '../modules/discussion';
import type { CreatePlaybackMedia } from '../modules/playback';
import type { LessonTranscript } from '../modules/transcript';
import type { LearningCourse } from '../modules/playback';
import type { PurchaseOrder } from '../modules/purchase';

// Route guards never touch transcripts; a proxy keeps this stub from drifting every time the port
// grows a method.
const transcriptStub = new Proxy({} as TranscriptRepository, {
  get() {
    return () => {
      throw new Error('Transcripts are not used by route guard tests');
    };
  },
});
const documentStub = new Proxy({} as DocumentRepository, {
  get() {
    return () => {
      throw new Error('Lesson documents are not used by route guard tests');
    };
  },
});
const discussionStub = new Proxy({} as DiscussionRepository, {
  get() {
    return () => {
      throw new Error('Discussion is not used by route guard tests');
    };
  },
});
const teachStub = new Proxy({} as TeachRepository, {
  get() {
    return () => {
      throw new Error('Teach is not used by route guard tests');
    };
  },
});
import type { Locale } from '../app/composition/locale';
import { createI18n, I18nProvider } from '../app/providers/i18n';
import { pageTitle } from '../app/composition/page-title';
import { asBrandedId } from '../contracts/course';
import type {
  AdminCourse,
  AdminCourseQuery,
  CourseDetail,
  CourseId,
  CourseTree,
  CourseTreeEdit,
} from '../contracts/course';
import type { AdminUser, AdminUserQuery } from '../modules/admin';
import type { AdminCourseRepository } from '../modules/admin';
import type { AdminUserRepository } from '../modules/admin';
import type { CourseRepository } from '../modules/catalog';
import type { LessonVideoRepository } from '../modules/media';
import type { PlaybackRepository } from '../modules/playback';
import type { AuthenticatedUser, Role } from '../modules/identity';
import { routeTree } from '../routeTree.gen';

const currentUserUrl = `${apiOrigin()}/api/v1/auth/me`;
const logoutUrl = `${apiOrigin()}/api/v1/auth/logout`;
const authenticationRequired = {
  error: { code: 'authentication_required', message: 'x', requestId: 'a'.repeat(32) },
};
const dependencyUnavailable = {
  error: { code: 'dependency_unavailable', message: 'x', requestId: 'b'.repeat(32) },
};
const server = setupServer(
  http.get(currentUserUrl, () => HttpResponse.json(authenticationRequired, { status: 401 })),
);
const purchaseStub: PurchaseRepository = {
  start: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  status: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  checkout: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
};
const observedAdminQueries: AdminCourseQuery[] = [];
const observedAdminUserQueries: AdminUserQuery[] = [];

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

// multilingualEditor fixtures: unmount and drop their caches so no QueryClient GC timers outlive a test.
const multilingualTeardown: (() => void)[] = [];

afterEach(() => {
  for (const teardown of multilingualTeardown.splice(0)) teardown();
  focusManager.setFocused(undefined);
  observedAdminQueries.length = 0;
  observedAdminUserQueries.length = 0;
  server.resetHandlers();
});

afterAll(() => server.close());

function user(role: Role): AuthenticatedUser {
  return {
    id: `40000000-0000-4000-8000-00000000000${role === 'student' ? '1' : role === 'instructor' ? '2' : '3'}`,
    email: `${role}@courseforge.local`,
    displayName: role,
    emailVerified: true,
    twoFactorEnabled: false,
    role,
  };
}

type CourseAccessOverrides = {
  readonly course?: CourseDetail;
  readonly defaultViewTransition?: true;
  /** Replaces the course read entirely: failures, slow answers (C3b). */
  readonly getPublished?: CourseRepository['getPublished'];
  readonly reviews?: Partial<
    Pick<CourseRepository, 'ownReview' | 'listLearningReviews' | 'putReview' | 'deleteReview'>
  >;
  readonly membership?: EnrollmentRepository['membership'];
  readonly enroll?: EnrollmentRepository['enroll'];
  readonly workspace?: {
    teach?: Partial<TeachRepository>;
    enrollment?: Partial<EnrollmentRepository>;
  };
  readonly readDetail?: (id: CourseId, signal: AbortSignal) => Promise<CourseTree>;
};

function createTestRouter(
  href: string,
  cachedSession: AuthenticatedUser | null,
  locale: Locale = 'uk',
  adminCourses: readonly AdminCourse[] = [],
  adminOverrides: Partial<AdminCourseRepository> = {},
  adminUsers: readonly AdminUser[] = [],
  adminUserOverrides: Partial<AdminUserRepository> = {},
  playbackOverrides: Partial<PlaybackRepository> = {},
  transcriptRepository: TranscriptRepository = transcriptStub,
  discussionRepository: DiscussionRepository = discussionStub,
  createMediaOverride?: CreatePlaybackMedia,
  purchaseRepository: PurchaseRepository = purchaseStub,
  courseAccess: CourseAccessOverrides = {},
  documentRepository: DocumentRepository = documentStub,
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const i18n = createI18n(locale);
  const identityDependencies = {
    ...createSessionQueries(createSession(createApiSessionRepository())),
    shouldLoadCurrentUser: true,
  };
  const catalogRepository: CourseRepository = {
    listPublished: async (query) => ({
      ok: true,
      value: {
        items: [],
        pagination: { limit: query.limit, offset: query.offset, total: 0 },
      },
    }),
    getPublished: async (slug, signal) =>
      courseAccess.getPublished !== undefined
        ? courseAccess.getPublished(slug, signal)
        : courseAccess.course === undefined
          ? { ok: false, error: { code: 'course_not_found' } }
          : { ok: true, value: courseAccess.course },
    listReviews: async () => ({ ok: true, value: { rating: null, items: [], nextCursor: null } }),
    reportReview: async () => ({ ok: true, value: undefined }),
    putReview: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    deleteReview: async () => ({ ok: true, value: undefined }),
    listLearningReviews: async () => ({
      ok: true,
      value: { rating: null, items: [], nextCursor: null },
    }),
    ownReview: async () => ({
      ok: true,
      value: { eligibility: 'review_not_started', review: null },
    }),
    ...courseAccess.reviews,
  };
  const adminRepository: AdminCourseRepository = {
    list: async (query) => {
      observedAdminQueries.push(query);
      const filtered = adminCourses.filter(
        (course) =>
          (query.status === undefined || course.status === query.status) &&
          (query.search === '' || course.title.toLowerCase().includes(query.search.toLowerCase())),
      );
      return {
        ok: true,
        value: {
          items: filtered.slice(query.offset, query.offset + query.limit),
          pagination: { limit: query.limit, offset: query.offset, total: filtered.length },
          statusCounts: {
            total: adminCourses.length,
            draft: adminCourses.filter((course) => course.status === 'draft').length,
            published: adminCourses.filter((course) => course.status === 'published').length,
            archived: adminCourses.filter((course) => course.status === 'archived').length,
          },
        },
      };
    },
    load: async () => ({ ok: false, error: { code: 'course_not_found' } }),
    listInstructors: async () => ({ ok: true, value: [] }),
    create: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    save: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    transition: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    delete: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    ...adminOverrides,
  };
  const adminUserRepository: AdminUserRepository = {
    list: async (query) => {
      observedAdminUserQueries.push(query);
      const searched = adminUsers.filter(
        (listed) =>
          (query.status === undefined || listed.status === query.status) &&
          (query.q === '' ||
            listed.email.toLowerCase().includes(query.q.toLowerCase()) ||
            listed.displayName.toLowerCase().includes(query.q.toLowerCase())),
      );
      return {
        ok: true,
        value: {
          items: searched.slice(query.offset, query.offset + query.limit),
          pagination: { limit: query.limit, offset: query.offset, total: searched.length },
        },
      };
    },
    setStatus: async () => ({ ok: true, value: null }),
    delete: async () => ({ ok: true, value: null }),
    resetPassword: async () => ({ ok: true, value: null }),
    ...adminUserOverrides,
  };
  const lessonVideoRepository: LessonVideoRepository = {
    mint: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    listByCourse: async () => ({ ok: true, value: [] }),
    retry: async () => ({ ok: false, error: { code: 'video_not_found' } }),
    transfer: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    cancelUpload: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  };
  const unavailable = async () =>
    ({ ok: false, error: { code: 'dependency_unavailable' } }) as const;
  const audioTrackRepository: AudioTrackRepository = {
    list: unavailable,
    mint: unavailable,
    rename: unavailable,
    setDefault: unavailable,
    remove: unavailable,
    transfer: unavailable,
    cancelUpload: unavailable,
  };
  const playbackRepository: PlaybackRepository = {
    getCourse: async () => ({ ok: false, error: { code: 'course_not_found' } }),
    play: async () => ({ ok: false, error: { code: 'lesson_not_found' } }),
    heartbeat: async () => ({ ok: false, error: { code: 'playback_session_expired' } }),
    ...playbackOverrides,
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [href] }),
    ...(courseAccess.workspace
      ? { parseSearch: parseUrlSearch, stringifySearch: stringifyUrlSearch }
      : {}),
    context: {
      queryClient,
      i18n,
      admin: {
        ...createAdminQueries(createAuthoring(adminRepository)),
        users: createAdminUserQueries(createUserAdministration(adminUserRepository)),
        videos: createAdminVideoQueries(createLessonVideos(lessonVideoRepository)),
        audioTracks: createAdminAudioQueries(createAudioTracks(audioTrackRepository)),
        transcripts: createTranscriptQueries(transcriptStub),
        grants: createAdminGrantQueries({
          grant: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
        }),
        drafts: createDraftQueries({
          listDrafts: async () => ({ ok: true, value: [] }),
          listTranscripts: async () => ({ ok: true, value: [] }),
          regenerate: async () => ({ ok: true, value: undefined }),
        }),
        stats: createAdminStatsQueries({
          snapshot: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          timeseries: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
        }),
        documents: createAdminDocumentQueries({
          getDraft: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          saveDraft: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          publish: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          uploadImage: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
        }),
      },
      // Route guards never open the editor, so the in-memory store is the whole truth here.
      transcriptHistory: createMemoryTranscriptHistory(),
      acknowledgedDeletions: createAcknowledgedDeletions(queryClient),
      identityDependencies,
      catalog: createCatalogQueries(createCatalog(catalogRepository)),
      learn: {
        ...createLearnQueries(playbackRepository, catalogRepository),
        ...createTranscriptQueries(transcriptRepository),
        ...createDocumentQueries(documentRepository),
        discussion: createDiscussionQueries(discussionRepository),
        purchase: createPurchaseQueries(purchaseRepository),
        primeAv1Probe: () => undefined,
        createMedia:
          createMediaOverride ??
          ((_video, _callbacks) => ({
            kind: 'native',
            load: () => undefined,
            stopLoad: () => undefined,
            selectLevel: () => undefined,
            selectAudioTrack: () => false,
            destroy: () => undefined,
          })),
      },
      teach: {
        ...createTeachQueries(
          courseAccess.workspace
            ? new Proxy(teachStub, {
                get(target, name: keyof TeachRepository) {
                  return courseAccess.workspace?.teach?.[name] ?? Reflect.get(target, name);
                },
              })
            : teachStub,
        ),
        readDetail:
          courseAccess.readDetail ??
          (async (): Promise<CourseTree> => {
            throw new Error('dependency_unavailable');
          }),
        detail: (id) =>
          queryOptions({
            queryKey: ['teach', 'courses', 'tree', id],
            queryFn: async ({ signal }): Promise<CourseTree> => {
              if (courseAccess.readDetail) return courseAccess.readDetail(id, signal);
              throw new Error('dependency_unavailable');
            },
          }),
        documents: createTeachDocumentQueries({
          getDraft: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          saveDraft: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          publish: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
          uploadImage: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
        }),
      },
      enrollment: createEnrollmentQueries({
        membership:
          courseAccess.membership ??
          (async () => ({ ok: true, value: { member: false, state: null } })),
        enroll:
          courseAccess.enroll ??
          (async () => ({ ok: false, error: { code: 'dependency_unavailable' } })),
        myMemberships: async () => ({ ok: true, value: [] }),
        roster: async () => ({ ok: true, value: { entries: [], nextCursor: null } }),
        block: async () => ({ ok: true, value: undefined }),
        unblock: async () => ({ ok: true, value: undefined }),
        reportLecturer: async () => ({ ok: true, value: undefined }),
        reportStudent: async () => ({ ok: true, value: undefined }),
        participantReports: async () => ({ ok: true, value: { items: [], nextCursor: null } }),
        resolveReport: async () => ({ ok: true, value: undefined }),
        revoke: async () => ({ ok: true, value: undefined }),
        refundQueue: async () => ({ ok: true, value: { items: [] } }),
        refundOrder: async () => ({ ok: true, value: undefined }),
        declineRefund: async () => ({ ok: true, value: undefined }),
        revokeRefund: async () => ({ ok: true, value: undefined }),
        ...courseAccess.workspace?.enrollment,
      }),
    },
    ...(courseAccess.defaultViewTransition
      ? { defaultViewTransition: true, defaultPreload: 'intent', defaultPreloadDelay: 0 }
      : {}),
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
    Wrap: ({ children }) => <I18nProvider instance={i18n}>{children}</I18nProvider>,
  });
  queryClient.setQueryData(sessionQueryKey, cachedSession);
  return router;
}

function adminTree(owner: AuthenticatedUser): CourseTree {
  return {
    id: asBrandedId('10000000-0000-4000-8000-000000000001', 'course'),
    slug: 'owned-course',
    title: 'Власний курс',
    summary: 'Практичний курс',
    description: 'Опис курсу',
    status: 'draft',
    instructorId: owner.id,
    createdAt: '2026-09-05T10:15:30.000000Z',
    updatedAt: '2026-09-05T10:15:30.000001Z',
    publishedAt: null,
    price: null,
    studentCount: 0,
    modules: [],
  };
}

function createRoutePortalHost() {
  // Keep modal portal listeners off document.body, which later route tests share.
  const host = document.createElement('div');
  document.body.append(host);
  multilingualTeardown.push(() => host.remove());
  return host;
}

function renderRouter(
  router: ReturnType<typeof createTestRouter>,
  onCommit?: () => void,
  portalHost?: HTMLElement,
) {
  const app = (
    <QueryClientProvider client={router.options.context.queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  return render(
    onCommit === undefined ? (
      app
    ) : (
      <Profiler id="route" onRender={onCommit}>
        {app}
      </Profiler>
    ),
    portalHost === undefined
      ? undefined
      : {
          wrapper: ({ children }) => (
            <UNSAFE_PortalProvider getContainer={() => portalHost}>
              {children}
            </UNSAFE_PortalProvider>
          ),
        },
  );
}

function answerWith(current: AuthenticatedUser | null) {
  server.use(
    http.get(currentUserUrl, () =>
      current === null
        ? HttpResponse.json(authenticationRequired, { status: 401 })
        : HttpResponse.json(current),
    ),
  );
}

test.each([
  ['/learn', '/login?returnTo=%2Flearn'],
  ['/admin', '/login?returnTo=%2Fadmin'],
])('G01/G02/G13 redirects an anonymous visit to %s', async (href, expected) => {
  answerWith(null);
  const router = createTestRouter(href, null);

  await router.load();

  expect(router.state.location.href).toBe(expected);
});

test.each(['student', 'instructor', 'admin'] satisfies Role[])(
  'R36 shows the %s role their «Моє навчання» list at /learn (enrollment replaced the catalog redirect)',
  async (role) => {
    const signedIn = user(role);
    answerWith(signedIn);
    const router = createTestRouter('/learn', signedIn);

    await router.load();
    renderRouter(router);

    expect(router.state.location.href).toBe('/learn');
    expect(router.state.matches.find((match) => match.routeId === '/learn')?.meta).toEqual([
      { title: 'Моє навчання — CourseForge' },
    ]);
    // The tab takes the deepest match's title, and `/learn` also matches the empty splat (LD-3).
    expect(router.state.matches.filter((match) => match.meta !== undefined).at(-1)?.meta).toEqual([
      { title: 'Моє навчання — CourseForge' },
    ]);
    // The harness wires myMemberships → empty, so the list renders its empty state.
    expect(screen.getByText('Ви ще не записалися на жоден курс.')).toBeTruthy();
    expect(screen.queryByText('Сторінку не знайдено')).toBeNull();
    expect(screen.queryByText('Ваші викладацькі курси')).toBeNull();
  },
);

test('R24 keeps the generated route tree equal to the complete expected path list', () => {
  const router = createTestRouter('/', null);
  const routes = Object.values(router.routesById)
    .filter((route) => route.id !== '__root__')
    .map((route) => ({ id: route.id, path: route.path, fullPath: route.fullPath }))
    .sort((left, right) => left.id.localeCompare(right.id));

  expect(routes).toEqual(
    [
      { id: '/', path: '/', fullPath: '/' },
      { id: '/admin', path: 'admin', fullPath: '/admin' },
      { id: '/admin/', path: '/', fullPath: '/admin/' },
      { id: '/admin/$', path: '$', fullPath: '/admin/$' },
      { id: '/admin/analytics', path: 'analytics', fullPath: '/admin/analytics' },
      {
        id: '/admin/courses/$courseId',
        path: 'courses/$courseId',
        fullPath: '/admin/courses/$courseId',
      },
      {
        id: '/admin/courses/$courseId_/lessons/$lessonId',
        path: 'courses/$courseId/lessons/$lessonId',
        fullPath: '/admin/courses/$courseId/lessons/$lessonId',
      },
      {
        id: '/admin/participant-reports',
        path: 'participant-reports',
        fullPath: '/admin/participant-reports',
      },
      { id: '/admin/learners', path: 'learners', fullPath: '/admin/learners' },
      { id: '/admin/refunds', path: 'refunds', fullPath: '/admin/refunds' },
      { id: '/admin/users/', path: 'users/', fullPath: '/admin/users/' },
      { id: '/courses/', path: 'courses/', fullPath: '/courses/' },
      { id: '/courses/$slug', path: 'courses/$slug', fullPath: '/courses/$slug' },
      { id: '/learn', path: 'learn', fullPath: '/learn' },
      { id: '/learn/$', path: '$', fullPath: '/learn/$' },
      { id: '/login', path: 'login', fullPath: '/login' },
      { id: '/register', path: 'register', fullPath: '/register' },
      { id: '/verify-email', path: 'verify-email', fullPath: '/verify-email' },
      { id: '/password/forgot', path: 'password/forgot', fullPath: '/password/forgot' },
      { id: '/password/reset', path: 'password/reset', fullPath: '/password/reset' },
      {
        id: '/email/change/confirm',
        path: 'email/change/confirm',
        fullPath: '/email/change/confirm',
      },
      { id: '/settings/account', path: 'settings/account', fullPath: '/settings/account' },
      { id: '/orders/$orderId', path: 'orders/$orderId', fullPath: '/orders/$orderId' },
      { id: '/teach', path: 'teach', fullPath: '/teach' },
      { id: '/teach/', path: '/', fullPath: '/teach/' },
      {
        id: '/teach/courses/$courseId',
        path: 'courses/$courseId',
        fullPath: '/teach/courses/$courseId',
      },
      {
        id: '/teach/courses/$courseId_/lessons/$lessonId',
        path: 'courses/$courseId/lessons/$lessonId',
        fullPath: '/teach/courses/$courseId/lessons/$lessonId',
      },
      { id: '/teach/learners', path: 'learners', fullPath: '/teach/learners' },
    ].sort((left, right) => left.id.localeCompare(right.id)),
  );
});

test('R31 keeps the instructor owner read-only without mounting the owner query', async () => {
  const instructor = user('instructor');
  const course = adminTree(instructor);
  let ownerRequests = 0;
  answerWith(instructor);
  const router = createTestRouter(`/admin/courses/${course.id}`, instructor, 'uk', [], {
    load: async () => ({ ok: true, value: course }),
    listInstructors: async () => {
      ownerRequests += 1;
      return { ok: true, value: [] };
    },
  });

  await router.load();
  renderRouter(router);

  expect(await screen.findByRole('heading', { name: 'Власний курс' })).toBeTruthy();
  expect(screen.getAllByText('instructor').length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /Власник/ })).toBeNull();
  expect(ownerRequests).toBe(0);
});

test('R31 mounts the owner picker query for an administrator', async () => {
  const admin = user('admin');
  const course = adminTree(admin);
  let ownerRequests = 0;
  answerWith(admin);
  const router = createTestRouter(`/admin/courses/${course.id}`, admin, 'uk', [], {
    load: async () => ({ ok: true, value: course }),
    listInstructors: async () => {
      ownerRequests += 1;
      return {
        ok: true,
        value: [{ id: admin.id, displayName: admin.displayName, role: 'admin' }],
      };
    },
  });

  await router.load();
  renderRouter(router);

  expect(await screen.findByRole('button', { name: /Власник/ })).toBeTruthy();
  expect(ownerRequests).toBe(1);
});

test('R32 degrades an unavailable admin owner picker without blocking save', async () => {
  const admin = user('admin');
  const owner = user('instructor');
  const course = adminTree(owner);
  let saves = 0;
  answerWith(admin);
  const router = createTestRouter(`/admin/courses/${course.id}`, admin, 'uk', [], {
    load: async () => ({ ok: true, value: course }),
    listInstructors: async () => ({
      ok: false,
      error: { code: 'dependency_unavailable' },
    }),
    save: async (_id, _updatedAt, edit: CourseTreeEdit) => {
      saves += 1;
      return {
        ok: true,
        value: { ...course, ...edit, updatedAt: '2026-09-05T10:15:30.000002Z' },
      };
    },
  });

  await router.load();
  renderRouter(router);
  expect(await screen.findByText(owner.id)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Власник/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

  await waitFor(() => expect(saves).toBe(1));
});

test('R35 returns to login with the editor address when the session ends mid-edit', async () => {
  const admin = user('admin');
  const course = adminTree(admin);
  answerWith(admin);
  const router = createTestRouter(`/admin/courses/${course.id}`, admin, 'uk', [], {
    load: async () => ({ ok: true, value: course }),
    listInstructors: async () => ({
      ok: true,
      value: [{ id: admin.id, displayName: admin.displayName, role: 'admin' }],
    }),
    save: async () => ({ ok: false, error: { code: 'authentication_required' } }),
  });

  await router.load();
  renderRouter(router);
  await userEvent.click(await screen.findByRole('button', { name: 'Зберегти зміни' }));

  await waitFor(() =>
    expect(router.state.location.href).toBe(`/login?returnTo=%2Fadmin%2Fcourses%2F${course.id}`),
  );
});

test('Ux03 unmatched /admin paths show the root NotFound and admin return link', async () => {
  const admin = user('admin');
  answerWith(admin);
  const router = createTestRouter('/admin/nope-xyz', admin);
  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'Повернутися до адміністрування' }).getAttribute('href'),
  ).toBe('/admin');
  expect(screen.getByRole('complementary')).toBeTruthy();
  expect(router.state.location.pathname).toBe('/admin/nope-xyz');
  expect(observedAdminQueries).toEqual([]);
});

test('G04 gives a student the same not-found answer for /admin as an unknown address', async () => {
  const student = user('student');
  answerWith(student);
  const adminRouter = createTestRouter('/admin', student);
  await adminRouter.load();
  const adminScreen = renderRouter(adminRouter);
  const adminAnswer = screen.getByRole('heading', { name: 'Сторінку не знайдено' }).textContent;
  // Refused, the student stays in the client app: its header (with their name)
  // and no admin sidebar — not a bare page with no way back.
  expect(screen.getByText(student.displayName)).toBeTruthy();
  expect(screen.queryByRole('complementary')).toBeNull();
  adminScreen.unmount();

  const unknownRouter = createTestRouter('/unknown', student);
  await unknownRouter.load();
  renderRouter(unknownRouter);

  expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' }).textContent).toBe(
    adminAnswer,
  );
});

test('W guard gives a student the same not-found answer for /teach as an unknown address', async () => {
  const student = user('student');
  answerWith(student);
  const teachRouter = createTestRouter('/teach', student);
  await teachRouter.load();
  const teachScreen = renderRouter(teachRouter);
  const teachAnswer = screen.getByRole('heading', { name: 'Сторінку не знайдено' }).textContent;
  expect(screen.getByText(student.displayName)).toBeTruthy();
  expect(screen.queryByRole('complementary')).toBeNull();
  teachScreen.unmount();

  const unknownRouter = createTestRouter('/unknown', student);
  await unknownRouter.load();
  renderRouter(unknownRouter);
  expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' }).textContent).toBe(
    teachAnswer,
  );
});

test.each(['instructor', 'admin'] satisfies Role[])(
  'G05 opens /admin for the %s role',
  async (role) => {
    const signedIn = user(role);
    answerWith(signedIn);
    const router = createTestRouter('/admin', signedIn);

    await router.load();
    renderRouter(router);

    expect(router.state.location.href).toBe('/admin');
    expect(screen.getByRole('heading', { name: 'Курси' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Створити курс' })).toBeTruthy();
    expect(screen.queryByText('Сторінку не знайдено')).toBeNull();
  },
);

test.each(['instructor', 'admin'] satisfies Role[])(
  'QA5 shows admin-only links according to the %s role',
  async (role) => {
    const viewer = user(role);
    answerWith(viewer);
    const router = createTestRouter('/admin', viewer);
    await router.load();
    renderRouter(router);

    const navigation = within(screen.getByRole('navigation', { name: 'Адмінка' }));
    for (const name of ['Учні', 'Скарги учасників', 'Повернення']) {
      expect(navigation.queryAllByRole('link', { name })).toHaveLength(role === 'admin' ? 1 : 0);
    }
  },
);

test.each(['/admin/learners', '/admin/participant-reports', '/admin/refunds'])(
  'QA5 refuses an instructor before the protected query for %s',
  async (href) => {
    const instructor = user('instructor');
    answerWith(instructor);
    const router = createTestRouter(href, instructor);
    await router.load();
    renderRouter(router);

    expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeTruthy();
    const { enrollment, queryClient, teach } = router.options.context;
    for (const { queryKey } of [
      teach.learners('admin', {}),
      enrollment.participantReports('open'),
      enrollment.refundQueue('pending'),
    ]) {
      expect(queryClient.getQueryState(queryKey)).toBeUndefined();
    }
  },
);

function teachIndexCourse(index: number, instructorId: string): AdminCourse {
  return {
    id: asBrandedId(`10000000-0000-4000-8000-${String(index).padStart(12, '0')}`, 'course'),
    slug: `owned-course-${index}`,
    title: `Owned course ${index}`,
    status: 'draft',
    instructorId,
    updatedAt: '2026-09-05T10:15:30.000000Z',
    lessonCount: 0,
    studentCount: 0,
    price: null,
  };
}

test('QA3 links the instructor’s courses across owner-scoped pages', async () => {
  const viewer = user('instructor');
  answerWith(viewer);
  const courses = Array.from({ length: 51 }, (_, index) => teachIndexCourse(index, viewer.id));
  const foreignCourses = [51, 52].map((index) => ({
    ...teachIndexCourse(index, '40000000-0000-4000-8000-000000000004'),
    title: `Other course ${index}`,
  }));
  const router = createTestRouter('/teach', viewer, 'en', [
    ...foreignCourses.slice(0, 1),
    ...courses,
    ...foreignCourses.slice(1),
  ]);
  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Your courses' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Owned course 50' }).getAttribute('href')).toBe(
    `/teach/courses/${courses[50]?.id}`,
  );
  expect(screen.queryAllByRole('link', { name: /^Other course/ })).toHaveLength(0);
  expect(observedAdminQueries.map((query) => query.offset)).toEqual([0, 50]);
});

test.each([500, 501])(
  'QA3 stops at ten course requests when the instructor owns %i courses',
  async (total) => {
    const viewer = user('instructor');
    answerWith(viewer);
    const courses = Array.from({ length: total }, (_, index) => teachIndexCourse(index, viewer.id));
    const router = createTestRouter('/teach', viewer, 'uk', courses);
    await router.load();
    renderRouter(router);

    expect(observedAdminQueries.map((query) => query.offset)).toEqual([
      0, 50, 100, 150, 200, 250, 300, 350, 400, 450,
    ]);
    expect(screen.getByText('Owned course 499', { selector: 'a' })).toBeTruthy();
    expect(screen.queryByText('Owned course 500')).toBeNull();
    const note = 'Показано перші 500 курсів.';
    const courseListLink = 'Перейти до списку курсів';
    if (total === 501) {
      expect(screen.getByText(note)).toBeTruthy();
      const fallback = screen.getByRole('link', { name: courseListLink });
      expect(fallback.getAttribute('href')).toBe('/admin');
      await userEvent.click(fallback);

      const search = await screen.findByRole('textbox', { name: 'Пошук курсів' });
      await userEvent.type(search, 'Owned course 500');
      await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));

      const table = await screen.findByRole('table', { name: 'Курси' });
      const row = await within(table).findByRole('row', { name: /Owned course 500/ });
      const moderation = within(row).getByRole('link', { name: 'Модерація' });
      const href = `/teach/courses/${courses[500]?.id}`;
      expect(moderation.getAttribute('href')).toBe(href);
      await userEvent.click(moderation);
      expect(await screen.findByRole('heading', { name: 'Робоче місце викладача' })).toBeTruthy();
      expect(router.state.location.pathname).toBe(href);
    } else {
      expect(screen.queryByText(note)).toBeNull();
      expect(screen.queryByRole('link', { name: courseListLink })).toBeNull();
    }
  },
);

test('QA3 sends admins to the course list without requesting courses from the teach index', async () => {
  const viewer = user('admin');
  answerWith(viewer);
  const router = createTestRouter('/teach', viewer, 'en');
  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Course moderation' })).toBeTruthy();
  expect(
    screen.getByText('Open the admin course list and select Moderation next to a course.'),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Go to the course list' }).getAttribute('href')).toBe(
    '/admin',
  );
  expect(observedAdminQueries).toEqual([]);
});

test.each(['admin', 'instructor'] satisfies Role[])(
  'QA3 shows the course moderation entry according to the %s role',
  async (role) => {
    const viewer = user(role);
    answerWith(viewer);
    const course: AdminCourse = {
      ...adminTree(user('instructor')),
      title: 'Instructor-owned course',
      lessonCount: 0,
    };
    const foreign = {
      ...teachIndexCourse(2, '40000000-0000-4000-8000-000000000004'),
      title: 'Other instructor’s course',
    };
    const router = createTestRouter(role === 'admin' ? '/teach' : '/admin', viewer, 'en', [
      course,
      foreign,
    ]);
    await router.load();
    renderRouter(router);

    if (role === 'admin') {
      await userEvent.click(screen.getByRole('link', { name: 'Go to the course list' }));
    }
    const table = await screen.findByRole('table', { name: 'Courses' });
    const foreignRow = within(table).getByRole('row', { name: /Other instructor’s course/ });
    expect(within(foreignRow).queryAllByRole('link', { name: 'Moderation' })).toHaveLength(
      role === 'admin' ? 1 : 0,
    );
    const row = within(table).getByRole('row', { name: /Instructor-owned course/ });
    const moderation = within(row).getByRole('link', { name: 'Moderation' });
    const href = `/teach/courses/${course.id}`;
    expect(moderation.getAttribute('href')).toBe(href);
    await userEvent.click(moderation);
    expect(await screen.findByRole('heading', { name: 'Instructor workspace' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(href);
  },
);

test('QA3 does not reuse a fresh admin course list after signing in as an instructor', async () => {
  const admin = user('admin');
  const instructor = user('instructor');
  const owned = teachIndexCourse(1, instructor.id);
  const foreign = {
    ...teachIndexCourse(2, '40000000-0000-4000-8000-000000000004'),
    title: 'Foreign course',
  };
  let current: AuthenticatedUser | null = admin;
  server.use(
    http.get(currentUserUrl, () =>
      current === null
        ? HttpResponse.json(authenticationRequired, { status: 401 })
        : HttpResponse.json(current),
    ),
    http.post(logoutUrl, () => {
      current = null;
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(`${apiOrigin()}/api/v1/auth/login`, () => {
      current = instructor;
      return HttpResponse.json(instructor);
    }),
  );
  const router = createTestRouter('/admin', admin, 'en', [], {
    list: async (query) => {
      observedAdminQueries.push(query);
      const items = current?.role === 'admin' ? [owned, foreign] : [owned];
      return {
        ok: true,
        value: {
          items,
          pagination: { limit: query.limit, offset: query.offset, total: items.length },
          statusCounts: { total: items.length, draft: items.length, published: 0, archived: 0 },
        },
      };
    },
  });

  await router.load();
  renderRouter(router);
  const adminRow = screen.getByRole('row', { name: /Foreign course/ });
  const foreignHref = `/teach/courses/${foreign.id}`;
  expect(within(adminRow).getByRole('link', { name: 'Moderation' }).getAttribute('href')).toBe(
    foreignHref,
  );
  expect(observedAdminQueries).toHaveLength(1);

  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/courses'));
  await act(() => router.navigate({ to: '/admin' }));
  expect(router.state.location.href).toBe('/login?returnTo=%2Fadmin');
  await userEvent.type(screen.getByLabelText('Email'), instructor.email);
  await userEvent.type(screen.getByLabelText('Password'), 'fixture-password');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

  const instructorList = await screen.findByRole('table', { name: 'Courses' });
  expect(router.state.location.pathname).toBe('/admin');
  expect(within(instructorList).queryByRole('row', { name: /Foreign course/ })).toBeNull();
  expect(
    within(instructorList)
      .getAllByRole('link', { name: 'Moderation' })
      .map((link) => link.getAttribute('href')),
  ).toEqual([`/teach/courses/${owned.id}`]);
  expect(observedAdminQueries).toHaveLength(2);
});

test('QA3 gives an instructor with no courses a localized empty state', async () => {
  const instructor = user('instructor');
  answerWith(instructor);
  const router = createTestRouter('/teach', instructor);
  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'У вас ще немає курсів.' })).toBeTruthy();
  const navigation = within(screen.getByRole('navigation', { name: 'Кабінет викладача' }));
  expect(navigation.getByRole('link', { name: 'Учні' }).getAttribute('href')).toBe(
    '/teach/learners',
  );
});

test('P16 renders an owner-scoped course row through the guarded memory route', async () => {
  const instructor = user('instructor');
  answerWith(instructor);
  const course: AdminCourse = {
    id: asBrandedId('10000000-0000-4000-8000-000000000001', 'course'),
    slug: 'owned-course',
    title: 'Власний курс',
    status: 'published',
    instructorId: instructor.id,
    updatedAt: '2026-09-05T10:15:30.000000Z',
    lessonCount: 6,
    studentCount: 4,
    price: null,
  };
  const router = createTestRouter('/admin?status=published', instructor, 'uk', [course]);

  await router.load();
  renderRouter(router);

  const table = screen.getByRole('table', { name: 'Курси' });
  expect(table).toBeTruthy();
  expect(
    within(table)
      .getByRole('link', { name: /^Власний курс/ })
      .getAttribute('href'),
  ).toBe('/admin/courses/10000000-0000-4000-8000-000000000001');
  expect(within(table).getByText('Опубліковано')).toBeTruthy();
  expect(observedAdminQueries).toEqual([
    { status: 'published', limit: 20, offset: 0, search: '', sort: 'recent' },
  ]);
});

test('B02 renders the admin list empty state without weakening the shell guard', async () => {
  const admin = user('admin');
  answerWith(admin);
  const router = createTestRouter('/admin', admin);

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Курси' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Курсів ще немає' })).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
  // The empty slot replaces the table and its pager (proto's editorial empty state).
  expect(screen.queryByRole('navigation', { name: 'Сторінки курсів' })).toBeNull();
  expect(observedAdminQueries).toEqual([{ limit: 20, offset: 0, search: '', sort: 'recent' }]);
});

test('S5 a sort clicked while the search submit is still loading keeps the search', async () => {
  const admin = user('admin');
  answerWith(admin);
  let releaseSearch: (() => void) | undefined;
  const searchHeld = new Promise<void>((resolve) => {
    releaseSearch = resolve;
  });
  const course: AdminCourse = {
    id: asBrandedId('10000000-0000-4000-8000-000000000001', 'course'),
    slug: 'postgres-course',
    title: 'Postgres course',
    status: 'draft',
    instructorId: admin.id,
    updatedAt: '2026-09-05T10:15:30.000000Z',
    lessonCount: 1,
    studentCount: 0,
    price: null,
  };
  const router = createTestRouter('/admin', admin, 'uk', [], {
    list: async (query) => {
      observedAdminQueries.push(query);
      // Hold only the first searched list, so the sort click lands while the search route is
      // still pending and this component still renders the unfiltered list.
      if (query.search !== '' && query.sort === 'recent') await searchHeld;
      return {
        ok: true,
        value: {
          items: [course],
          pagination: { limit: query.limit, offset: query.offset, total: 1 },
          statusCounts: { total: 1, draft: 1, published: 0, archived: 0 },
        },
      };
    },
  });
  // The browser keeps the previous match on screen for a second before a pending component; the
  // shared test router shows it at once, which would hide the list this race needs.
  router.options.defaultPendingMs = 60_000;

  await router.load();
  renderRouter(router);
  await userEvent.type(screen.getByRole('textbox', { name: 'Пошук курсів' }), 'postgres');
  await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));
  await waitFor(() => expect(router.state.location.search).toEqual({ search: 'postgres' }));
  await userEvent.click(screen.getByRole('button', { name: /Студенти/ }));
  releaseSearch?.();

  await waitFor(() =>
    expect(router.state.location.search).toEqual({ search: 'postgres', sort: 'students' }),
  );
});

test('R34 keeps unusable admin search text in the URL and queries with independent defaults', async () => {
  const admin = user('admin');
  answerWith(admin);
  const href = '/admin?status=nonsense&page=abc&x=1';
  const router = createTestRouter(href, admin);

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Курси' })).toBeTruthy();
  expect(screen.queryByText('Не вдалося відкрити сторінку')).toBeNull();
  expect(router.state.location.href).toBe(href);
  expect(observedAdminQueries).toEqual([{ limit: 20, offset: 0, search: '', sort: 'recent' }]);
});

test('R21 keeps unusable user search text in the URL and loads default directory filters', async () => {
  const admin = user('admin');
  answerWith(admin);
  const href = '/admin/users?status=nonsense&page=abc';
  const router = createTestRouter(href, admin);

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Користувачі' })).toBeTruthy();
  expect(screen.queryByText('Не вдалося відкрити сторінку')).toBeNull();
  expect(router.state.location.href).toBe(href);
  expect(observedAdminUserQueries).toEqual([{ q: '', limit: 20, offset: 0, sort: 'name' }]);
});

test('R24 gives an instructor not-found at /admin/users before loading the directory', async () => {
  const instructor = user('instructor');
  answerWith(instructor);
  const router = createTestRouter('/admin/users', instructor);

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Користувачі' })).toBeNull();
  expect(observedAdminUserQueries).toEqual([]);
});

test.each([
  { role: null, expected: '/login?returnTo=%2Fadmin%3Fstatus%3Dnonsense%26page%3Dabc' },
  { role: 'student', expected: '/admin?status=nonsense&page=abc' },
] satisfies ReadonlyArray<{ role: Role | null; expected: string }>)(
  'R34 keeps the shell refusal for the $role role with unusable search',
  async ({ role, expected }) => {
    const signedIn = role === null ? null : user(role);
    answerWith(signedIn);
    const router = createTestRouter('/admin?status=nonsense&page=abc', signedIn);

    await router.load();
    if (role !== null) {
      renderRouter(router);
      expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeTruthy();
    }

    expect(router.state.location.href).toBe(expected);
    expect(observedAdminQueries).toEqual([]);
  },
);

test.each([
  ['/learn/go/intro?lesson=3', null, '/login?returnTo=%2Flearn%2Fgo%2Fintro%3Flesson%3D3'],
  ['/admin/courses', null, '/login?returnTo=%2Fadmin%2Fcourses'],
  ['/admin/nope-xyz?from=ux03', null, '/login?returnTo=%2Fadmin%2Fnope-xyz%3Ffrom%3Dux03'],
  ['/admin/nope-xyz?from=ux03', user('admin'), '/login?returnTo=%2Fadmin%2Fnope-xyz%3Ffrom%3Dux03'],
] as const)('G06 redirects anonymous nested address %s', async (href, cached, expected) => {
  answerWith(null);
  const router = createTestRouter(href, cached);

  await router.load();

  expect(router.state.location.href).toBe(expected);
});

test('G06 applies the parent role matrix to signed-in nested addresses', async () => {
  const student = user('student');
  answerWith(student);
  const learnRouter = createTestRouter('/learn/go/intro', student);
  await learnRouter.load();
  const learnScreen = renderRouter(learnRouter);
  expect(screen.getByRole('heading', { name: 'Ваше навчання' })).toBeTruthy();
  learnScreen.unmount();

  const adminRouter = createTestRouter('/admin/courses', student);
  await adminRouter.load();
  renderRouter(adminRouter);
  expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeTruthy();
});

test('R11 renders course access denial instead of a session failure', async () => {
  const student = user('student');
  answerWith(student);
  const router = createTestRouter(
    '/learn/foreign-draft',
    student,
    'uk',
    [],
    {},
    [],
    {},
    {
      getCourse: async () => ({ ok: false, error: { code: 'course_forbidden' } }),
    },
  );

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Немає доступу до курсу' })).toBeTruthy();
  expect(screen.getByText('Цей курс недоступний для вашого облікового запису.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Перейти до каталогу' }).getAttribute('href')).toBe(
    '/courses',
  );
  expect(screen.queryByRole('link', { name: 'Спробувати ще раз' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Не вдалося перевірити сеанс' })).toBeNull();
});

test.each([
  ['course_not_found', 'Сторінку не знайдено'],
  ['course_forbidden', 'Немає доступу до курсу'],
  ['dependency_unavailable', 'Не вдалося перевірити сеанс'],
] as const)('DP2-NF1 maps %s on a direct lesson URL', async (code, heading) => {
  const student = user('student');
  answerWith(student);
  const href = '/learn/unknown-course/30000000-0000-4000-8000-000000000001';
  const router = createTestRouter(
    href,
    student,
    'uk',
    [],
    {},
    [],
    {},
    {
      getCourse: async () => ({ ok: false, error: { code } }),
    },
  );

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
  const retry = screen.queryByRole('link', { name: 'Спробувати ще раз' });
  expect(retry?.getAttribute('href') ?? null).toBe(code === 'dependency_unavailable' ? href : null);
});

test('K18 keeps the lesson usable when discussion loading fails', async () => {
  const student = user('student');
  const lessonId = '30000000-0000-4000-8000-000000000001';
  const course: LearningCourse = {
    id: '10000000-0000-4000-8000-000000000001',
    slug: 'go',
    title: 'Go basics',
    summary: 'Practice',
    description: 'Learn Go.',
    status: 'published',
    updatedAt: '2026-09-01T00:00:00Z',
    price: null,
    continueLessonId: lessonId,
    modules: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        title: 'Basics',
        lessons: [
          {
            id: lessonId,
            title: 'Ownership',
            videoState: 'ready',
            position: 0,
            completed: false,
            clientSeq: 0,
            audioTracks: [],
            isPreview: false,
            locked: false,
          },
        ],
      },
    ],
  };
  const transcript: LessonTranscript = {
    lessonId,
    language: 'en',
    updatedAt: '2026-09-28T10:00:00Z',
    stale: false,
    segments: [
      {
        id: '70000000-0000-4000-8000-000000000001',
        startMs: 0,
        endMs: 1_000,
        text: 'The first line',
        documentIds: [],
      },
    ],
    documents: [],
  };
  const transcriptRepository: TranscriptRepository = {
    getLessonTranscript: async () => ({ ok: true, value: transcript }),
    saveLessonTranscript: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    listCourseDocuments: async () => ({ ok: true, value: [] }),
    addCourseDocument: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    removeCourseDocument: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  };
  const discussionRepository: DiscussionRepository = {
    list: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    publish: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    update: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
    remove: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  };
  answerWith(student);
  const router = createTestRouter(
    `/learn/${course.slug}/${lessonId}`,
    student,
    'en',
    [],
    {},
    [],
    {},
    { getCourse: async () => ({ ok: true, value: course }) },
    transcriptRepository,
    discussionRepository,
  );

  await router.load();
  renderRouter(router);

  expect(await screen.findByRole('heading', { name: 'Ownership' })).toBeTruthy();
  expect(await screen.findByRole('heading', { name: 'Transcript' })).toBeTruthy();
  const panel = screen.getByRole('region', { name: 'Discussion' });
  expect(await within(panel).findByText('The service is unavailable. Try again.')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Could not verify your session' })).toBeNull();
});

test('G08 shows the route pending state while protected navigation revalidates', async () => {
  const admin = user('admin');
  let release: (() => void) | undefined;
  let requestStarted = false;
  const responseGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(currentUserUrl, async () => {
      requestStarted = true;
      await responseGate;
      return HttpResponse.json(admin);
    }),
  );
  const router = createTestRouter('/', admin);
  await router.load();
  renderRouter(router);

  const navigation = router.navigate({ to: '/admin' });
  await waitFor(() => expect(requestStarted).toBe(true));
  expect(await screen.findByText('Перевіряємо сеанс')).toBeTruthy();
  if (release === undefined) throw new Error('The delayed identity response was not initialized');
  release();
  await navigation;

  expect(await screen.findByRole('heading', { name: 'Курси' })).toBeTruthy();
});

test('G09 renders a localized retryable route error when identity is unavailable', async () => {
  const admin = user('admin');
  server.use(
    http.get(currentUserUrl, () => HttpResponse.json(dependencyUnavailable, { status: 503 })),
  );
  const router = createTestRouter('/admin', admin);

  await router.load();
  renderRouter(router);

  expect(screen.getByRole('heading', { name: 'Не вдалося перевірити сеанс' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Спробувати ще раз' }).getAttribute('href')).toBe(
    '/admin',
  );
  expect(router.state.location.href).toBe('/admin');

  answerWith(admin);
  await router.invalidate({ sync: true });

  expect(await screen.findByRole('heading', { name: 'Курси' })).toBeTruthy();
});

test('G11 revalidates a cached identity and redirects when the session has ended', async () => {
  const admin = user('admin');
  answerWith(null);
  const router = createTestRouter('/admin', admin);

  await router.load();

  expect(router.state.location.href).toBe('/login?returnTo=%2Fadmin');
  expect(router.options.context.queryClient.getQueryData(sessionQueryKey)).toBe(null);
});

test('G12 leaves a mounted protected route when focus revalidation ends the session', async () => {
  const admin = user('admin');
  let current: AuthenticatedUser | null = admin;
  server.use(
    http.get(currentUserUrl, () =>
      current === null
        ? HttpResponse.json(authenticationRequired, { status: 401 })
        : HttpResponse.json(current),
    ),
  );
  const router = createTestRouter('/admin', admin);
  await router.load();
  renderRouter(router);
  expect(screen.getByRole('heading', { name: 'Курси' })).toBeTruthy();

  current = null;
  focusManager.setFocused(false);
  focusManager.setFocused(true);

  await waitFor(() => expect(router.state.location.href).toBe('/login?returnTo=%2Fadmin'));
});

test('G24 signs out, clears the cached identity and navigates to the catalog', async () => {
  const admin = user('admin');
  let current: AuthenticatedUser | null = admin;
  let currentUserRequests = 0;
  let logoutRequests = 0;
  server.use(
    http.get(currentUserUrl, () => {
      currentUserRequests += 1;
      return current === null
        ? HttpResponse.json(authenticationRequired, { status: 401 })
        : HttpResponse.json(current);
    }),
    http.post(logoutUrl, () => {
      logoutRequests += 1;
      current = null;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const router = createTestRouter('/learn', admin);
  await router.load();
  renderRouter(router);
  expect(currentUserRequests).toBe(1);

  await userEvent.click(screen.getByRole('button', { name: 'Вийти' }));

  await waitFor(() => expect(router.state.location.href).toBe('/courses'));
  await waitFor(() => expect(router.state.status).toBe('idle'));
  expect(logoutRequests).toBe(1);
  expect(router.options.context.queryClient.getQueryData(sessionQueryKey)).toBe(null);
  // Both header layouts offer sign-in to a guest: the wide row and the compact row (G0).
  expect(
    screen.getAllByRole('link', { name: 'Увійти' }).map((link) => link.getAttribute('href')),
  ).toEqual(['/login', '/login']);
  expect(screen.queryByText('admin')).toBeNull();

  await router.navigate({ to: '/learn' });
  expect(router.state.location.href).toBe('/login?returnTo=%2Flearn');
  expect(currentUserRequests).toBe(2);
});

test('G25 ignores a second sign-out while the first request is pending', async () => {
  const admin = user('admin');
  answerWith(null);
  const browser = userEvent.setup();
  let logoutRequests = 0;
  let release: (() => void) | undefined;
  const responseGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.post(logoutUrl, async () => {
      logoutRequests += 1;
      await responseGate;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const router = createTestRouter('/', admin);
  await router.load();
  renderRouter(router);

  await browser.click(screen.getByRole('button', { name: 'Вийти' }));
  const pendingButton = await screen.findByRole('button', { name: 'Виходимо…' });
  expect(pendingButton.hasAttribute('disabled')).toBe(true);
  await browser.click(pendingButton);
  expect(logoutRequests).toBe(1);

  if (release === undefined) throw new Error('The delayed logout response was not initialized');
  release();
  await waitFor(() => expect(router.state.location.href).toBe('/courses'));
  await waitFor(() => expect(router.state.status).toBe('idle'));
});

test.each([
  {
    locale: 'uk',
    signOut: 'Вийти',
    login: 'Увійти',
    message: 'Сеанс у браузері завершено, але сервер не підтвердив вихід.',
  },
  {
    locale: 'en',
    signOut: 'Sign out',
    login: 'Log in',
    message: 'Your browser session ended, but the server did not confirm sign-out.',
  },
] satisfies ReadonlyArray<{ locale: Locale; signOut: string; login: string; message: string }>)(
  'G26/G31 ends the $locale local session and localizes the revocation failure',
  async ({ locale, signOut, login, message }) => {
    const admin = user('admin');
    answerWith(null);
    server.use(
      http.post(logoutUrl, () => HttpResponse.json(dependencyUnavailable, { status: 503 })),
    );
    const router = createTestRouter('/', admin, locale);
    await router.load();
    renderRouter(router);

    await userEvent.click(screen.getByRole('button', { name: signOut }));

    await waitFor(() => expect(router.state.location.href).toBe('/courses'));
    await waitFor(() => expect(router.state.status).toBe('idle'));
    expect(router.options.context.queryClient.getQueryData(sessionQueryKey)).toBe(null);
    expect(screen.getByRole('status').textContent).toContain(message);
    expect(
      screen.getAllByRole('link', { name: login }).map((link) => link.getAttribute('href')),
    ).toEqual(['/login', '/login']);
  },
);

function paidCourse(): LearningCourse {
  const lesson = (id: string, title: string, isPreview: boolean, locked: boolean) => ({
    id,
    title,
    videoState: 'ready' as const,
    position: 0,
    completed: false,
    clientSeq: 0,
    audioTracks: [],
    isPreview,
    locked,
  });
  return {
    id: '10000000-0000-4000-8000-000000000009',
    slug: 'paid-go',
    title: 'Paid Go',
    summary: 'Practice',
    description: 'Learn Go.',
    status: 'published',
    updatedAt: '2026-09-01T00:00:00Z',
    price: { minor: 189000, currency: 'UAH' },
    continueLessonId: null,
    modules: [
      {
        id: '20000000-0000-4000-8000-000000000009',
        title: 'Basics',
        lessons: [
          lesson('30000000-0000-4000-8000-000000000091', 'Locked first', false, true),
          lesson('30000000-0000-4000-8000-000000000092', 'Open preview', true, false),
        ],
      },
    ],
  };
}

test.each(['no modules', 'empty module', 'lessons without a continue target'] as const)(
  'renders the course entry for %s without loading membership',
  async (outline) => {
    const student = user('student');
    const course = paidCourse();
    const modules =
      outline === 'no modules'
        ? []
        : outline === 'empty module'
          ? course.modules.map((module) => ({ ...module, lessons: [] }))
          : course.modules;
    let membershipReads = 0;
    const membership: EnrollmentRepository['membership'] = async () => {
      membershipReads += 1;
      return { ok: true, value: { member: false, state: null } };
    };
    answerWith(student);
    const router = createTestRouter(
      `/learn/${course.slug}`,
      student,
      'uk',
      [],
      {},
      [],
      {},
      { getCourse: async () => ({ ok: true, value: { ...course, modules } }) },
      transcriptStub,
      discussionStub,
      undefined,
      purchaseStub,
      { membership },
    );

    await router.load();
    renderRouter(router);

    expect(router.state.location.pathname).toBe(`/learn/${course.slug}`);
    if (outline === 'lessons without a continue target') {
      expect(screen.getByRole('heading', { name: 'Ваше навчання' })).toBeTruthy();
      expect(screen.queryByText('Уроки цього курсу ще готуються')).toBeNull();
    } else {
      expect(screen.getByRole('heading', { level: 1, name: course.title })).toBeTruthy();
      expect(screen.getByText('Уроки цього курсу ще готуються')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Перейти до каталогу' }).getAttribute('href')).toBe(
        '/courses',
      );
    }
    expect(membershipReads).toBe(0);
    const { enrollment, queryClient } = router.options.context;
    expect(queryClient.getQueryState(enrollment.myMemberships().queryKey)).toBeUndefined();
  },
);

const pendingOrder: PurchaseOrder = {
  id: '60000000-0000-4000-8000-000000000009',
  courseId: '10000000-0000-4000-8000-000000000009',
  amount: { minor: 189000, currency: 'UAH' },
  status: 'pending',
  createdAt: '2026-10-01T10:00:00Z',
  paidAt: null,
};

function recordingPurchase(
  keys: string[],
  orders: readonly PurchaseOrder[],
  status: () => PurchaseOrder,
): PurchaseRepository {
  let next = 0;
  return {
    start: async (_courseId, key) => {
      keys.push(key);
      const order = orders[next++] ?? orders[orders.length - 1];
      return order === undefined
        ? { ok: false, error: { code: 'dependency_unavailable' } }
        : { ok: true, value: order };
    },
    status: async () => ({ ok: true, value: status() }),
    checkout: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  };
}

test('Pay11 a locked lesson offers the purchase and requests no lesson content', async () => {
  const student = user('student');
  const course = paidCourse();
  const lockedId = '30000000-0000-4000-8000-000000000091';
  const contentRequests: string[] = [];
  const keys: string[] = [];
  answerWith(student);
  const router = createTestRouter(
    `/learn/${course.slug}/${lockedId}`,
    student,
    'uk',
    [],
    {},
    [],
    {},
    {
      getCourse: async () => ({ ok: true, value: course }),
      play: async () => {
        contentRequests.push('play');
        return { ok: false, error: { code: 'playback_forbidden' } };
      },
    },
    new Proxy({} as TranscriptRepository, {
      get: () => () => {
        contentRequests.push('transcript');
        return Promise.resolve({ ok: false, error: { code: 'dependency_unavailable' } });
      },
    }),
    new Proxy({} as DiscussionRepository, {
      get: () => () => {
        contentRequests.push('discussion');
        return Promise.resolve({ ok: false, error: { code: 'dependency_unavailable' } });
      },
    }),
    undefined,
    recordingPurchase(keys, [pendingOrder], () => pendingOrder),
  );

  await router.load();
  renderRouter(router);

  expect(await screen.findByRole('heading', { level: 1, name: 'Locked first' })).toBeTruthy();
  expect(screen.getByText(/1\s?890/)).toBeTruthy();
  const outline = screen.getByRole('navigation', { name: 'Зміст курсу' });
  expect(within(outline).getByRole('link', { name: /Locked first.*Після покупки/ })).toBeTruthy();
  expect(within(outline).getByRole('link', { name: /Open preview.*Відкритий урок/ })).toBeTruthy();

  await userEvent.click(screen.getByRole('button', { name: 'Купити курс' }));

  await waitFor(() => expect(router.state.location.pathname).toBe(`/orders/${pendingOrder.id}`));
  expect(router.state.location.search).toEqual({ course: course.slug });
  expect(
    await screen.findByText(
      'Оплату ще не завершено. Якщо ви вже оплатили, сторінка оновиться сама.',
    ),
  ).toBeTruthy();
  expect(keys).toHaveLength(1);
  expect(contentRequests).toEqual([]);
});

test('O05 a failed order retries under a new idempotency key (assumptions, O05 prerequisites)', async () => {
  const student = user('student');
  const failed: PurchaseOrder = { ...pendingOrder, status: 'failed' };
  const second: PurchaseOrder = { ...pendingOrder, id: '60000000-0000-4000-8000-00000000000a' };
  const keys: string[] = [];
  answerWith(student);
  const router = createTestRouter(
    `/orders/${failed.id}?course=paid-go`,
    student,
    'uk',
    [],
    {},
    [],
    {},
    {},
    transcriptStub,
    discussionStub,
    undefined,
    recordingPurchase(keys, [second], () => (keys.length === 0 ? failed : second)),
  );

  await router.load();
  renderRouter(router);

  expect(await screen.findByText('Оплата не пройшла. Можна спробувати ще раз.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Спробувати ще раз' }));

  await waitFor(() => expect(router.state.location.pathname).toBe(`/orders/${second.id}`));
  expect(keys).toHaveLength(1);
  expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
});

test('a paid order survives the checkout-409 then already-owned retry race', async () => {
  const student = user('student');
  const keys: string[] = [];
  let statusCalls = 0;
  answerWith(student);
  const router = createTestRouter(
    `/orders/${pendingOrder.id}?course=paid-go`,
    student,
    'uk',
    [],
    {},
    [],
    {},
    {},
    transcriptStub,
    discussionStub,
    undefined,
    {
      start: async (_courseId, key) => {
        keys.push(key);
        return { ok: false, error: { code: 'course_already_owned' as const } };
      },
      status: async () => {
        statusCalls += 1;
        return statusCalls === 1
          ? { ok: true, value: pendingOrder }
          : {
              ok: true,
              value: { ...pendingOrder, status: 'paid', paidAt: '2026-10-01T10:01:00Z' },
            };
      },
      checkout: async () => ({ ok: false, error: { code: 'checkout_already_opened' as const } }),
    },
  );

  await router.load();
  renderRouter(router);

  await userEvent.click(await screen.findByRole('button', { name: 'Перейти до оплати' }));
  expect(
    await screen.findByText('Не вдалося зв’язатися з сервером. Спробуйте ще раз.'),
  ).toBeTruthy();
  expect(await screen.findByText('Оплату зараховано — курс відкрито.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Перейти до курсу' })).toBeTruthy();
  expect(router.state.location.pathname).toBe(`/orders/${pendingOrder.id}`);
  expect(keys).toHaveLength(1);
});

test.each([
  { search: '', metadata: { courseTitle: 'Paid Go', courseSlug: 'paid-go' } },
  { search: '?course=legacy-slug', metadata: { courseTitle: 'Paid Go', courseSlug: 'paid-go' } },
  { search: '?course=paid-go', metadata: {} },
])(
  'Pay13 a paid order re-reads the course outline with search "$search"',
  async ({ search, metadata }) => {
    const student = user('student');
    const paid: PurchaseOrder = {
      ...pendingOrder,
      ...metadata,
      status: 'paid',
      paidAt: '2026-10-01T10:01:00Z',
    };
    answerWith(student);
    const router = createTestRouter(
      `/orders/${paid.id}${search}`,
      student,
      'uk',
      [],
      {},
      [],
      {},
      {
        getCourse: async () => ({ ok: true, value: paidCourse() }),
      },
      transcriptStub,
      discussionStub,
      undefined,
      recordingPurchase([], [], () => paid),
    );
    await router.load();
    // The outline was cached before the purchase, as it is after visiting a locked lesson.
    const { queryClient, learn } = router.options.context;
    await queryClient.prefetchQuery(learn.course('paid-go'));
    renderRouter(router);

    expect(await screen.findByText('Оплату зараховано — курс відкрито.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Перейти до курсу' }).getAttribute('href')).toBe(
      '/learn/paid-go',
    );
    // Not mounted here, so it is marked stale and re-read when the course opens again.
    await waitFor(() =>
      expect(queryClient.getQueryState(learningCourseQueryKey('paid-go'))?.isInvalidated).toBe(
        true,
      ),
    );
  },
);

test('an unsafe course slug on the order page is dropped from the way back', async () => {
  const student = user('student');
  answerWith(student);
  const router = createTestRouter(
    `/orders/${pendingOrder.id}?course=..%2Fadmin`,
    student,
    'uk',
    [],
    {},
    [],
    {},
    {},
    transcriptStub,
    discussionStub,
    undefined,
    recordingPurchase([], [], () => pendingOrder),
  );
  await router.load();
  renderRouter(router);
  const catalog = await screen.findByRole('link', { name: 'До каталогу' });
  expect(catalog.getAttribute('href')).toBe('/courses');
  expect(screen.queryByRole('link', { name: 'Повернутися до курсу' })).toBeNull();
});

test.each([pendingOrder.id, 'invalid-id'])(
  'shows the missing-order heading at %s',
  async (orderId) => {
    const student = user('student');
    answerWith(student);
    const purchase: PurchaseRepository = {
      ...purchaseStub,
      status: async () => ({ ok: false, error: { code: 'order_not_found' } }),
    };
    const router = createTestRouter(
      `/orders/${orderId}?course=paid-go`,
      student,
      'uk',
      [],
      {},
      [],
      {},
      {},
      transcriptStub,
      discussionStub,
      undefined,
      purchase,
    );
    await router.load();
    renderRouter(router);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Замовлення не знайдено' }),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'До каталогу' }).getAttribute('href')).toBe('/courses');
  },
);

// Mount the actual guarded editor with real query adapters and controlled ports.
async function multilingualEditor(ready = true, portalHost?: HTMLElement) {
  const actor = user('admin');
  answerWith(actor);
  const lessonId = '20000000-0000-4000-8000-000000000001';
  const videoId = '50000000-0000-4000-8000-000000000001';
  const trackId = '60000000-0000-4000-8000-000000000001';
  const course = {
    ...adminTree(actor),
    modules: [
      {
        id: asBrandedId('10000000-0000-4000-8000-000000000101', 'module'),
        title: 'Module',
        lessons: [{ id: asBrandedId(lessonId, 'lesson'), title: 'Lesson', isPreview: false }],
      },
    ],
  };
  const router = createTestRouter(`/admin/courses/${course.id}`, actor, 'en', [], {
    load: async () => ({ ok: true, value: course }),
  });
  const context = router.options.context;
  const state = {
    tracks: [
      {
        trackId,
        videoId,
        kind: 'embedded',
        language: 'en',
        label: 'Original',
        isDefault: true,
        multilingual: false,
        state: 'ready',
        updatedAt: 'T1',
      },
      {
        trackId: '60000000-0000-4000-8000-000000000002',
        videoId,
        kind: 'uploaded',
        language: 'en-gb',
        label: 'British',
        isDefault: false,
        multilingual: false,
        state: 'ready',
        updatedAt: 'T1',
      },
    ] as AudioTrack[],
    videos: [
      {
        videoId,
        lessonId,
        state: 'ready',
        generation: 1,
        originalName: 'video.mp4',
        declaredBytes: 1,
        receivedBytes: 1,
        updatedAt: 'T1',
      },
    ] as LessonVideo[],
    inventoryReads: 0,
    inventoryFailure: false,
    putFailure: false,
    puts: [] as Parameters<TranscriptRepository['saveLessonTranscript']>[],
    requested: [] as (string | undefined)[],
    bases: new Map<string, LessonTranscript>([
      [
        'en',
        {
          lessonId,
          language: 'en',
          updatedAt: 'EN1',
          stale: false,
          segments: [
            { id: 'english', startMs: 0, endMs: 1000, text: 'English lines', documentIds: [] },
          ],
          documents: [],
        },
      ],
      [
        'en-gb',
        {
          lessonId,
          language: 'en-gb',
          updatedAt: 'GB1',
          stale: false,
          segments: [
            { id: 'british', startMs: 0, endMs: 1000, text: 'British lines', documentIds: [] },
          ],
          documents: [],
        },
      ],
    ]),
    deferredLanguage: '' as string,
    releaseLanguage: undefined as (() => void) | undefined,
  };
  context.admin.videos.videos.listByCourse = async () => ({ ok: true, value: state.videos });
  context.admin.audioTracks.tracks.list = async () => ({
    ok: true,
    value: { items: state.tracks, multilingualDefault: true },
  });
  const transcriptRepository: TranscriptRepository = {
    ...transcriptStub,
    getLessonTranscript: async (_id, language) => {
      state.requested.push(language);
      if (language === state.deferredLanguage)
        await new Promise<void>((resolve) => {
          state.releaseLanguage = resolve;
        });
      return {
        ok: true,
        value: state.bases.get(language ?? 'en') ?? {
          lessonId,
          language: null,
          updatedAt: null,
          stale: false,
          segments: [],
          documents: [],
        },
      };
    },
    listCourseDocuments: async () => ({ ok: true, value: [] }),
    saveLessonTranscript: async (...args) => {
      state.puts.push(args);
      if (state.putFailure) return { ok: false, error: { code: 'dependency_unavailable' } };
      const [id, input] = args;
      state.bases.set(input.language, {
        lessonId: id,
        language: input.language,
        updatedAt: 'SAVED2',
        stale: false,
        segments: [...input.segments],
        documents: [],
      });
      return { ok: true, value: { updatedAt: 'SAVED2' } };
    },
  };
  context.admin.transcripts = createTranscriptQueries(transcriptRepository);
  context.admin.drafts.drafts.listTranscripts = async () => {
    state.inventoryReads++;
    return state.inventoryFailure
      ? { ok: false, error: { code: 'dependency_unavailable' } }
      : {
          ok: true,
          value: [...state.bases.values()].map((base) => ({
            language: base.language ?? 'en',
            updatedAt: base.updatedAt ?? '',
            stale: false,
            isPrimary: base.language === 'en',
          })),
        };
  };
  if (!ready) {
    state.videos = [];
    context.admin.drafts.drafts.listDrafts = async () => ({
      ok: true,
      value: ['First default draft', 'Last sibling draft'].map((text, index) => ({
        lessonId,
        trackId: index === 0 ? trackId : '60000000-0000-4000-8000-000000000002',
        trackLanguage: 'en',
        trackMultilingual: false,
        state: 'ready',
        language: 'en',
        updatedAt: 'D1',
        failure: null,
        stale: false,
        assetId: null,
        generation: 1,
        segments: [{ id: `draft-${index}`, startMs: 0, endMs: 1000, text }],
      })),
    });
  }
  await router.load();
  const view = render(
    <>
      <style>{'.lesson-language-panel[inert] { display: none; }'}</style>
      <QueryClientProvider client={context.queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </>,
    portalHost === undefined
      ? undefined
      : {
          wrapper: ({ children }) => (
            <UNSAFE_PortalProvider getContainer={() => portalHost}>
              {children}
            </UNSAFE_PortalProvider>
          ),
        },
  );
  multilingualTeardown.push(() => {
    view.unmount();
    context.queryClient.clear();
  });
  await userEvent.click(await screen.findByRole('tab', { name: 'Lessons' }));
  if (ready) await screen.findByRole('tab', { name: /English.*Default/ });
  await screen.findByDisplayValue('English lines');
  return { router, context, state, view, lessonId, videoId, trackId };
}

test('guarded editor forwards multilingual server default and language-specific transcript reads', async () => {
  const f = await multilingualEditor();
  expect(screen.getByRole('switch', { name: 'Multiple languages' })).toHaveProperty(
    'checked',
    true,
  );
  expect(f.state.requested).toContain('en');
  expect(f.state.requested).toContain('en-gb');
  await userEvent.click(screen.getByRole('tab', { name: 'en-gb' }));
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
    'value',
    'British lines',
  );
});

test.each([false, true])(
  'guarded rename retains previous lines while new language response waits, dirty=%s',
  async (dirty) => {
    const f = await multilingualEditor();
    if (dirty)
      fireEvent.change(screen.getByRole('textbox', { name: 'Line 1 text' }), {
        target: { value: 'My edit' },
      });
    f.state.deferredLanguage = 'fr';
    f.state.bases.set('fr', {
      lessonId: f.lessonId,
      language: 'fr',
      updatedAt: 'FR1',
      stale: false,
      segments: [{ id: 'french', startMs: 0, endMs: 1000, text: 'French lines', documentIds: [] }],
      documents: [],
    });
    f.state.tracks = f.state.tracks.map((track) =>
      track.trackId === f.trackId ? { ...track, language: 'fr' } : track,
    );
    await act(async () => {
      await f.context.queryClient.invalidateQueries({
        queryKey: ['admin', 'audio-tracks', 'list', f.videoId],
        exact: true,
      });
    });
    await waitFor(() => expect(f.state.releaseLanguage).toBeTypeOf('function'));
    expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
      'value',
      dirty ? 'My edit' : 'English lines',
    );
    await act(async () => {
      f.state.releaseLanguage?.();
    });
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
        'value',
        dirty ? 'My edit' : 'French lines',
      ),
    );
  },
);

test('guarded fresh inventory error prevents PUT and retains edited lines', async () => {
  const f = await multilingualEditor();
  fireEvent.change(screen.getByRole('textbox', { name: 'Line 1 text' }), {
    target: { value: 'Keep me' },
  });
  f.state.inventoryFailure = true;
  fireEvent.click(screen.getByRole('button', { name: 'Save the transcript' }));
  await screen.findByText('Could not verify the track — try again.');
  expect(f.state.puts).toHaveLength(0);
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty('value', 'Keep me');
});

test('guarded Save refreshes inventory and every lesson language, isolates sibling and uses latest token', async () => {
  const f = await multilingualEditor();
  const client = f.context.queryClient;
  client.setQueryData(lessonTranscriptQueryKey(f.lessonId), f.state.bases.get('en'));
  client.setQueryData(lessonTranscriptQueryKey('sibling', 'en'), { marker: 'untouched' });
  const before = f.state.inventoryReads;
  fireEvent.change(screen.getByRole('textbox', { name: 'Line 1 text' }), {
    target: { value: 'Saved lines' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save the transcript' }));
  await screen.findByText('Transcript saved.');
  expect(f.state.inventoryReads).toBeGreaterThan(before);
  expect(client.getQueryState(lessonTranscriptQueryKey(f.lessonId))?.isInvalidated).toBe(true);
  expect(client.getQueryData(lessonTranscriptQueryKey(f.lessonId, 'en'))).toMatchObject({
    updatedAt: 'SAVED2',
  });
  expect(client.getQueryData(lessonTranscriptQueryKey(f.lessonId, 'en-gb'))).toMatchObject({
    updatedAt: 'GB1',
  });
  expect(f.state.requested.filter((language) => language === 'en-gb').length).toBeGreaterThan(1);
  expect(client.getQueryState(lessonTranscriptQueryKey('sibling', 'en'))?.isInvalidated).toBe(
    false,
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Line 1 text' }), {
    target: { value: 'Saved again' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save the transcript' }));
  await waitFor(() => expect(f.state.puts).toHaveLength(2));
  expect(f.state.puts[1]?.[1].expectedUpdatedAt).toBe('SAVED2');
});

test('failed guarded PUT does not invalidate settled inventory or any lesson transcript', async () => {
  const f = await multilingualEditor();
  const before = f.state.inventoryReads;
  const reads = f.state.requested.length;
  f.state.putFailure = true;
  fireEvent.change(screen.getByRole('textbox', { name: 'Line 1 text' }), {
    target: { value: 'Keep me' },
  });
  const invalidations: unknown[] = [];
  const stop = f.context.queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'invalidate')
      invalidations.push(event.query.queryKey);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save the transcript' }));
  await screen.findByText('The service is unavailable. Try again.');
  stop();
  expect(f.state.inventoryReads).toBe(before + 1); // fresh Save verification only
  expect(f.state.requested).toHaveLength(reads);
  expect(invalidations).toEqual([]);
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty('value', 'Keep me');
});

test('guarded single-editor fallback loads the first default draft while no Ready video exists', async () => {
  await multilingualEditor(false, createRoutePortalHost());
  fireEvent.click(await screen.findByRole('button', { name: 'Load draft into editor' }));
  fireEvent.click(screen.getByRole('button', { name: 'Load the draft' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Load the draft' }),
  );
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
    'value',
    'First default draft',
  );
});

test('guarded upload forwards enabled multilingual mode to mint and transfers the new track', async () => {
  const f = await multilingualEditor();
  const minted: unknown[] = [];
  const transferred: unknown[] = [];
  f.context.admin.audioTracks.tracks.mint = async (...args) => {
    minted.push(args);
    return {
      ok: true,
      value: {
        trackId: '60000000-0000-4000-8000-000000000003',
        uploadUrl: '/uploads/audio/60000000-0000-4000-8000-000000000003',
        chunkBytes: 8388608,
        maxBytes: 524288000,
        expiresAt: '2026-11-17T12:00:00Z',
      },
    };
  };
  f.context.admin.audioTracks.tracks.transfer = async (target, file) => {
    transferred.push([target, file.name, file.size]);
    return { ok: true, value: null };
  };
  const browser = userEvent.setup();
  // Select through RAC's native control; the behavior under test is route metadata forwarding.
  const select = screen
    .getByRole('region', { name: 'Audio tracks' })
    .querySelector<HTMLSelectElement>('select');
  if (select === null) throw new Error('Native upload-language control must be rendered');
  fireEvent.change(select, { target: { value: 'pl' } });
  await browser.type(screen.getByRole('textbox', { name: 'Track name' }), 'Polish dub');
  const input = screen
    .getByRole('region', { name: 'Audio tracks' })
    .querySelector<HTMLInputElement>('input[type="file"]');
  if (input === null) throw new Error('Audio upload input must be rendered');
  await browser.upload(input, new File(['audio'], 'dub.m4a', { type: 'audio/mp4' }));
  await waitFor(() => expect(transferred).toHaveLength(1));
  expect(await screen.findByRole('switch', { name: 'Multiple languages' })).toHaveProperty(
    'checked',
    true,
  );
  expect(minted).toEqual([
    [
      '50000000-0000-4000-8000-000000000001',
      {
        declaredBytes: 5,
        originalName: 'dub.m4a',
        language: 'pl',
        label: 'Polish dub',
        multilingual: true,
      },
    ],
  ]);
  expect(transferred).toEqual([
    [
      {
        kind: 'new',
        ticket: {
          trackId: '60000000-0000-4000-8000-000000000003',
          uploadUrl: '/uploads/audio/60000000-0000-4000-8000-000000000003',
          chunkBytes: 8388608,
          maxBytes: 524288000,
          expiresAt: '2026-11-17T12:00:00Z',
        },
      },
      'dub.m4a',
      5,
    ],
  ]);
});

test('guarded track switch forwards enabled multilingual mode through route composition', async () => {
  const f = await multilingualEditor();
  const calls: unknown[] = [];
  f.context.admin.audioTracks.tracks.rename = async (...args) => {
    calls.push(args);
    const original = f.state.tracks[0];
    if (original === undefined) throw new Error('Original track must exist');
    const updated = { ...original, multilingual: true };
    f.state.tracks = [updated, ...f.state.tracks.slice(1)];
    return { ok: true, value: updated };
  };
  const toggle = screen.getByRole('switch', {
    name: 'Multiple languages in track Original (English)',
  });
  expect(toggle).toHaveProperty('checked', false);
  toggle.focus();
  await userEvent.keyboard(' ');
  await waitFor(() => expect(toggle).toHaveProperty('checked', true));
  expect(calls).toEqual([
    [
      '50000000-0000-4000-8000-000000000001',
      '60000000-0000-4000-8000-000000000001',
      'en',
      'Original',
      true,
    ],
  ]);
});

test('guarded sibling tab loads its own ASR draft and preserves default editor lines', async () => {
  const f = await multilingualEditor(true, createRoutePortalHost());
  f.context.admin.drafts.drafts.listDrafts = async () => ({
    ok: true,
    value: [
      {
        lessonId: f.lessonId,
        trackId: '60000000-0000-4000-8000-000000000001',
        trackLanguage: 'en',
        trackMultilingual: false,
        state: 'ready',
        language: 'en',
        updatedAt: 'D1',
        failure: null,
        stale: false,
        assetId: null,
        generation: 1,
        segments: [{ id: 'default-draft', startMs: 0, endMs: 1000, text: 'Default recognized' }],
      },
      {
        lessonId: f.lessonId,
        trackId: '60000000-0000-4000-8000-000000000002',
        trackLanguage: 'en-gb',
        trackMultilingual: false,
        state: 'ready',
        language: 'en',
        updatedAt: 'D2',
        failure: null,
        stale: false,
        assetId: null,
        generation: 1,
        segments: [{ id: 'british-draft', startMs: 0, endMs: 1000, text: 'British recognized' }],
      },
    ],
  });
  await act(async () => {
    await f.context.queryClient.invalidateQueries({ queryKey: ['admin', 'draft', f.lessonId] });
  });
  await userEvent.click(screen.getByRole('tab', { name: 'en-gb' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Load draft into editor' }));
  await userEvent.click(screen.getByRole('button', { name: 'Load the draft' }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Load the draft' }),
  );
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
    'value',
    'British recognized',
  );
  await userEvent.click(screen.getByRole('tab', { name: /English.*Default/ }));
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
    'value',
    'English lines',
  );
});

test('guarded regeneration sends the selected sibling track to the draft repository', async () => {
  const f = await multilingualEditor();
  const calls: unknown[] = [];
  f.context.admin.drafts.drafts.regenerate = async (...args) => {
    calls.push(args);
    return { ok: true, value: undefined };
  };
  await userEvent.click(screen.getByRole('tab', { name: 'en-gb' }));
  await userEvent.click(screen.getByRole('button', { name: 'Generate transcript' }));
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls).toEqual([
    ['20000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000002'],
  ]);
});

test('guarded fresh track failure retains edits and prevents PUT until a successful retry', async () => {
  const f = await multilingualEditor();
  const list = f.context.admin.audioTracks.tracks.list;
  f.context.admin.audioTracks.tracks.list = async () => ({
    ok: false,
    error: { code: 'dependency_unavailable' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'Line 1 text' }), {
    target: { value: 'Keep track failure edit' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save the transcript' }));
  await screen.findByText('Could not verify the track — try again.');
  expect(f.state.puts).toEqual([]);
  expect(screen.getByRole('textbox', { name: 'Line 1 text' })).toHaveProperty(
    'value',
    'Keep track failure edit',
  );
  f.context.admin.audioTracks.tracks.list = list;
  fireEvent.click(screen.getByRole('button', { name: 'Save the transcript' }));
  await screen.findByText('Transcript saved.');
  expect(f.state.puts).toHaveLength(1);
  expect(f.state.puts[0]?.[1]).toMatchObject({
    language: 'en',
    expectedUpdatedAt: 'EN1',
    segments: [{ text: 'Keep track failure edit' }],
  });
});

test('guarded editor reads language inventory for its own lesson through route composition', async () => {
  const f = await multilingualEditor();
  const calls: string[] = [];
  const read = f.context.admin.drafts.drafts.listTranscripts;
  f.context.admin.drafts.drafts.listTranscripts = async (id, signal) => {
    calls.push(id);
    return read(id, signal);
  };
  await act(async () => {
    await f.context.queryClient.invalidateQueries({ queryKey: ['admin', 'transcript-inventory'] });
  });
  expect(calls).toEqual(['20000000-0000-4000-8000-000000000001']);
  expect(screen.getByRole('tab', { name: 'en-gb' })).toBeTruthy();
});

// MS4 exercises the real learn route and Query options, including the repository call (not only
// the helper's decision). Each fixture owns its cache, media and remembered preferences.
async function captionRouteFixture({
  videoState = 'ready',
  locked = false,
  emailVerified = true,
  tracks = [
    { language: 'en', isDefault: true },
    { language: 'de', isDefault: false },
  ],
  remembered = null,
  read,
  readDocument,
  readDiscussion,
  discussionWrites,
  reviewRepository,
  onCommit,
  portalHost,
  paid = false,
  preview = false,
  viewerRole = 'student',
  courseAccess,
  locale = 'en',
  play,
}: {
  videoState?: LearningCourse['modules'][number]['lessons'][number]['videoState'];
  locked?: boolean;
  emailVerified?: boolean;
  tracks?: readonly { language: string; isDefault: boolean }[];
  remembered?: string | null;
  read?: TranscriptRepository['getLessonTranscript'];
  readDocument?: DocumentRepository['getLearnLessonDocument'];
  readDiscussion?: DiscussionRepository['list'];
  discussionWrites?: Partial<
    Pick<DiscussionRepository, 'publish' | 'update' | 'remove' | 'report'>
  >;
  reviewRepository?: NonNullable<CourseAccessOverrides['reviews']>;
  onCommit?: () => void;
  portalHost?: HTMLElement;
  paid?: boolean;
  preview?: boolean;
  viewerRole?: Role;
  courseAccess?: Pick<CourseAccessOverrides, 'membership' | 'readDetail'>;
  locale?: Locale;
  play?: PlaybackRepository['play'];
} = {}) {
  const lessonId = '30000000-0000-4000-8000-000000000001';
  const student = { ...user(viewerRole), emailVerified };
  const course: LearningCourse = {
    id: '10000000-0000-4000-8000-000000000001',
    slug: 'caption-course',
    title: 'Caption course',
    summary: '',
    description: '',
    status: 'published',
    updatedAt: '2026-09-01T00:00:00Z',
    price: paid ? { minor: 189000, currency: 'UAH' } : null,
    continueLessonId: lessonId,
    modules: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        title: 'Module',
        lessons: [
          {
            id: lessonId,
            title: 'Caption lesson',
            videoState,
            position: 0,
            completed: false,
            clientSeq: 0,
            audioTracks: tracks,
            isPreview: preview,
            locked,
          },
          {
            id: '30000000-0000-4000-8000-000000000002',
            title: 'Caption lesson B',
            videoState: 'ready',
            position: 0,
            completed: false,
            clientSeq: 0,
            audioTracks: [{ language: 'de', isDefault: true }],
            isPreview: false,
            locked: false,
          },
        ],
      },
    ],
  };
  const requests: Array<string | undefined> = [];
  const transcript = (language: string | null): LessonTranscript => ({
    lessonId,
    language,
    updatedAt: null,
    stale: false,
    segments: [
      {
        id: '70000000-0000-4000-8000-000000000001',
        startMs: 0,
        endMs: 1000,
        text: `Caption ${language}`,
        documentIds: [],
      },
    ],
    documents: [],
  });
  const repository: TranscriptRepository = {
    ...transcriptStub,
    getLessonTranscript: async (id, language, signal) => {
      requests.push(language);
      return read ? read(id, language, signal) : { ok: true, value: transcript(language ?? 'uk') };
    },
  };
  const media: { callbacks?: import('../modules/playback').PlaybackMediaCallbacks } = {};
  const createMedia: CreatePlaybackMedia = (video, callbacks) => {
    media.callbacks = callbacks;
    Object.defineProperty(video, 'play', { configurable: true, value: () => Promise.resolve() });
    return {
      kind: 'hls',
      load: () => callbacks.onCaptionSelection({ state: 'pending' }),
      stopLoad() {},
      selectLevel() {},
      selectAudioTrack: () => false,
      destroy() {},
    };
  };
  const discussion: DiscussionRepository = {
    ...discussionStub,
    list: readDiscussion ?? (async () => ({ ok: true, value: { threads: [], nextCursor: null } })),
    ...discussionWrites,
  };
  localStorage.setItem('courses.player.prefs.v1', JSON.stringify({ audioLanguage: remembered }));
  answerWith(student);
  const router = createTestRouter(
    `/learn/${course.slug}/${lessonId}`,
    student,
    locale,
    [],
    {},
    [],
    {},
    {
      getCourse: async () => ({ ok: true, value: course }),
      play:
        play ??
        (async () => ({
          ok: true,
          value: {
            playbackId: '0123456789abcdef0123456789abcdef',
            mediaPath: '/media/p/test/master.m3u8',
            clientSeq: 0,
            heartbeatSeconds: 30,
            ownershipTtlSeconds: 180,
          },
        })),
    },
    repository,
    discussion,
    createMedia,
    purchaseStub,
    {
      membership: async () => ({ ok: true, value: { state: 'active' } }),
      ...courseAccess,
      ...(reviewRepository === undefined ? {} : { reviews: reviewRepository }),
    },
    readDocument === undefined ? documentStub : { getLearnLessonDocument: readDocument },
  );
  await router.load();
  const view = renderRouter(router, onCommit, portalHost);
  multilingualTeardown.push(() => {
    view.unmount();
    router.options.context.queryClient.clear();
    localStorage.clear();
  });
  if (!emailVerified) await screen.findByRole('heading', { name: 'Confirm your email to watch' });
  await screen.findByRole('heading', { level: 1, name: 'Caption lesson' });
  return { requests, media, transcript, router };
}

test('QA10 a free lesson hides both write forms after denial and restores them in place', async () => {
  let revoked = false;
  let playRequests = 0;
  const { router } = await captionRouteFixture({
    play: async () => {
      playRequests += 1;
      revoked = true;
      return { ok: false, error: { code: 'playback_forbidden' } };
    },
    courseAccess: {
      membership: async () => ({ ok: true, value: { state: revoked ? 'revoked' : 'active' } }),
    },
    reviewRepository: {
      ownReview: async () => ({ ok: true, value: { eligibility: 'ok', review: null } }),
    },
  });
  const { queryClient } = router.options.context;
  const courseKey = learningCourseQueryKey('caption-course');
  const initialReads = queryClient.getQueryState(courseKey)?.dataUpdateCount ?? 0;

  const discussion = within(screen.getByRole('region', { name: 'Discussion' }));
  const review = within(screen.getByRole('region', { name: 'Your review' }));
  expect(await discussion.findByRole('textbox')).toBeTruthy();
  expect(await review.findByRole('textbox')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Play' }));

  await screen.findByText(
    'Comments and reviews are unavailable because you no longer have access to this lesson.',
  );
  await waitFor(() =>
    expect(queryClient.getQueryState(courseKey)?.dataUpdateCount).toBeGreaterThan(initialReads),
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Caption lesson' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Discussion' })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Your review' })).toBeNull();
  expect(
    (await screen.findByRole('link', { name: 'Read reviews on the course page' })).getAttribute(
      'href',
    ),
  ).toBe('/courses/caption-course#reviews-heading');

  revoked = false;
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  const restoredDiscussion = within(await screen.findByRole('region', { name: 'Discussion' }));
  const restoredReview = within(await screen.findByRole('region', { name: 'Your review' }));
  expect(await restoredDiscussion.findByRole('textbox')).toBeTruthy();
  expect(await restoredReview.findByRole('textbox')).toBeTruthy();
  expect(screen.queryByText(/no longer have access to this lesson/)).toBeNull();
  expect(router.state.location.pathname).toBe(
    '/learn/caption-course/30000000-0000-4000-8000-000000000001',
  );
  expect(playRequests).toBe(1);
});

test('QA10 a pending initial membership read cannot undo a playback denial', async () => {
  let releaseInitialRead = () => {};
  const initialRead = new Promise<void>((resolve) => {
    releaseInitialRead = resolve;
  });
  let membershipReads = 0;
  let revoked = false;
  const { router } = await captionRouteFixture({
    play: async () => {
      revoked = true;
      return { ok: false, error: { code: 'playback_forbidden' } };
    },
    courseAccess: {
      membership: async () => {
        const state = revoked ? 'revoked' : 'active';
        membershipReads += 1;
        if (membershipReads === 1) await initialRead;
        return { ok: true, value: { state } };
      },
    },
    reviewRepository: {
      ownReview: async () => ({ ok: true, value: { eligibility: 'ok', review: null } }),
    },
  });
  const { enrollment, queryClient } = router.options.context;
  const { queryKey } = enrollment.membership(
    '10000000-0000-4000-8000-000000000001',
    user('student').id,
  );

  try {
    await waitFor(() => expect(membershipReads).toBe(1));
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    const refusal =
      'Comments and reviews are unavailable because you no longer have access to this lesson.';
    await screen.findByText(refusal);
    await act(async () => releaseInitialRead());
    await waitFor(() => expect(queryClient.getQueryState(queryKey)?.fetchStatus).toBe('idle'));

    expect(screen.getByText(refusal)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Discussion' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Your review' })).toBeNull();
    expect(queryClient.getQueryData(queryKey)).toEqual({ state: 'revoked' });
    expect(membershipReads).toBe(2);
  } finally {
    releaseInitialRead();
  }
});

test('QA10 known unverified identity gates contributions without mounting the player', async () => {
  let playRequests = 0;
  const { router } = await captionRouteFixture({
    emailVerified: false,
    play: async () => {
      playRequests += 1;
      return { ok: false, error: { code: 'email_not_verified' } };
    },
    reviewRepository: {
      ownReview: async () => ({ ok: true, value: { eligibility: 'ok', review: null } }),
    },
  });

  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  expect(playRequests).toBe(0);
  const { queryClient, learn } = router.options.context;
  await act(async () => {
    await queryClient.ensureQueryData(
      learn.ownReview('10000000-0000-4000-8000-000000000001', user('student').id),
    );
  });
  expect(screen.getByText(/Verify your email to comment or write a review/)).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'Request a new verification email' }).getAttribute('href'),
  ).toBe('/verify-email');
  const discussion = within(screen.getByRole('region', { name: 'Discussion' }));
  expect(await discussion.findByText('No comments yet.')).toBeTruthy();
  expect(discussion.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Your review' })).toBeNull();
  expect(screen.queryByText(/no longer have access to this lesson/)).toBeNull();
});

test('QA10 playback email refusal makes the contribution forms unavailable', async () => {
  await captionRouteFixture({
    portalHost: createRoutePortalHost(),
    play: async () => ({ ok: false, error: { code: 'email_not_verified' } }),
    readDiscussion: async () => ({
      ok: true,
      value: { threads: [{ root: ldComment, replies: [] }], nextCursor: null },
    }),
    reviewRepository: {
      ownReview: async () => ({ ok: true, value: { eligibility: 'ok', review: ldReview } }),
    },
  });
  const discussion = within(screen.getByRole('region', { name: 'Discussion' }));
  const review = within(screen.getByRole('region', { name: 'Your review' }));
  expect(await discussion.findByRole('textbox')).toBeTruthy();
  await userEvent.click(await review.findByRole('button', { name: 'Edit' }));
  expect(await review.findByRole('textbox')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Play' }));

  await screen.findByText(/Verify your email to comment or write a review/);
  expect(discussion.getByText(ldComment.body)).toBeTruthy();
  expect(discussion.queryByRole('textbox')).toBeNull();
  expect(discussion.queryByRole('button', { name: 'Reply' })).toBeNull();
  expect(review.queryByRole('textbox')).toBeNull();
  expect(review.queryByRole('button', { name: 'Edit' })).toBeNull();
  expect(review.getByRole('button', { name: 'Delete' })).toBeTruthy();

  await userEvent.click(discussion.getByRole('button', { name: 'Edit' }));
  expect(discussion.getByDisplayValue(ldComment.body)).toBeTruthy();
  await userEvent.click(discussion.getByRole('button', { name: 'Delete' }));
  expect(screen.getByRole('dialog', { name: 'Delete this comment?' })).toBeTruthy();
});

test.each([
  ['student', null, false],
  ['student', 'revoked', false],
  ['student', 'active', true],
  ['student', 'blocked', true],
  ['instructor', null, true],
  ['admin', null, true],
] as const)(
  'DP2-REV1 gates paid preview reviews for %s with membership %s',
  async (role, state, allowed) => {
    let reads = 0;
    await captionRouteFixture({
      videoState: null,
      paid: true,
      preview: true,
      viewerRole: role,
      courseAccess: {
        membership: async () => ({ ok: true, value: { state } }),
        readDetail: async () => adminTree(user('instructor')),
      },
      reviewRepository: {
        listLearningReviews: async () => {
          reads += 1;
          return { ok: true, value: { rating: null, items: [], nextCursor: null } };
        },
      },
    });

    if (allowed) {
      const reviews = within(screen.getByRole('region', { name: 'Reviews' }));
      expect(await reviews.findByText('No other reviews yet')).toBeTruthy();
      expect(reads).toBe(1);
      expect(reviews.queryByRole('link', { name: 'Read reviews on the course page' })).toBeNull();
    } else {
      const link = await screen.findByRole('link', { name: 'Read reviews on the course page' });
      const reviews = within(screen.getByRole('region', { name: 'Reviews' }));
      expect(reviews.getByRole('link')).toBe(link);
      expect(link.getAttribute('href')).toBe('/courses/caption-course#reviews-heading');
      expect(reads).toBe(0);
      expect(reviews.queryByRole('alert')).toBeNull();
    }
  },
);

test.each(['pagination', 'refetch'] as const)(
  'DP2-REV1 re-reads access after a review %s refusal and shows the public link without a loop',
  async (trigger) => {
    const courseId = '10000000-0000-4000-8000-000000000001';
    const viewerId = user('student').id;
    const reviewKey = learningReviewsQueryKey(courseId, viewerId);
    const courseKey = learningCourseQueryKey('caption-course');
    const membershipRefresh = holdRequest();
    const cursors: (string | null)[] = [];
    let membershipReads = 0;
    let revoked = false;
    server.use(
      http.get(`${apiOrigin()}/api/v1/learn/courses/${courseId}/reviews`, ({ request }) => {
        cursors.push(new URL(request.url).searchParams.get('cursor'));
        return revoked
          ? HttpResponse.json(
              { error: { code: 'course_forbidden', message: 'Forbidden', requestId: 'test' } },
              { status: 403 },
            )
          : HttpResponse.json({ rating: null, items: [], nextCursor: 'next-page' });
      }),
    );
    try {
      const { router } = await captionRouteFixture({
        videoState: null,
        paid: true,
        preview: true,
        courseAccess: {
          membership: async () => {
            membershipReads += 1;
            if (revoked) await membershipRefresh.promise;
            return { ok: true, value: { state: revoked ? 'revoked' : 'active' } };
          },
        },
        reviewRepository: { listLearningReviews: createApiCourseRepository().listLearningReviews },
      });
      const client = router.options.context.queryClient;
      const reviews = within(screen.getByRole('region', { name: 'Reviews' }));
      const more = await reviews.findByRole('button', { name: 'Show more' });
      const courseReads = client.getQueryState(courseKey)?.dataUpdateCount ?? 0;
      expect(membershipReads).toBe(1);
      revoked = true;
      if (trigger === 'pagination') await userEvent.setup().click(more);
      else void client.invalidateQueries({ queryKey: reviewKey, exact: true });

      await waitFor(() => expect(membershipReads).toBe(2));
      expect(reviews.queryByRole('alert')).toBeNull();
      await act(async () => membershipRefresh.resolve());
      const link = await screen.findByRole('link', { name: 'Read reviews on the course page' });
      expect(link.getAttribute('href')).toBe('/courses/caption-course#reviews-heading');
      const fallback = within(screen.getByRole('region', { name: 'Reviews' }));
      expect(fallback.queryByRole('alert')).toBeNull();
      expect(fallback.queryByRole('button')).toBeNull();
      await waitFor(() => expect(client.getQueryState(reviewKey)?.fetchStatus).toBe('idle'));
      expect(client.getQueryState(courseKey)?.dataUpdateCount).toBe(courseReads + 1);

      // A later cache invalidation still cannot refetch the disabled list.
      await act(() => client.invalidateQueries({ queryKey: reviewKey, exact: true }));
      expect(cursors).toEqual([null, trigger === 'pagination' ? 'next-page' : null]);
      expect(membershipReads).toBe(2);
    } finally {
      membershipRefresh.resolve();
    }
  },
);

test.each(['dependency_unavailable', 'invalid_response'] as const)(
  'DP2-REV1 lets the viewer retry a review list %s without re-reading membership',
  async (code) => {
    let membershipReads = 0;
    let reviewReads = 0;
    await captionRouteFixture({
      videoState: null,
      courseAccess: {
        membership: async () => {
          membershipReads += 1;
          return { ok: true, value: { state: 'active' } };
        },
      },
      reviewRepository: {
        listLearningReviews: async () => {
          reviewReads += 1;
          return reviewReads === 1
            ? { ok: false, error: { code } }
            : { ok: true, value: { rating: null, items: [], nextCursor: null } };
        },
      },
    });
    const reviews = within(screen.getByRole('region', { name: 'Reviews' }));
    await reviews.findByText('Could not load reviews');
    await userEvent.setup().click(reviews.getByRole('button', { name: 'Try again' }));
    await reviews.findByText('No other reviews yet');
    expect(membershipReads).toBe(1);
    expect(reviewReads).toBe(2);
  },
);

test('LD-4 resets the seek channel on the first commit of another lesson', async () => {
  const lessonB = '30000000-0000-4000-8000-000000000002';
  const page: DiscussionPage = {
    threads: [
      {
        root: {
          id: '40000000-0000-4000-8000-000000000001',
          author: { displayName: 'Ada' },
          body: 'Watch this part',
          positionMs: 12_000,
          createdAt: '2026-12-01T10:00:00Z',
          editedAt: null,
          removed: false,
          canEdit: false,
          canRemove: false,
        },
        replies: [],
      },
    ],
    nextCursor: null,
  };
  const seenInLessonB: boolean[] = [];
  const { router } = await captionRouteFixture({
    readDiscussion: async () => ({ ok: true, value: page }),
    onCommit: () => {
      if (screen.queryByRole('heading', { level: 1, name: 'Caption lesson B' }) !== null) {
        seenInLessonB.push(screen.queryByRole('button', { name: 'Go to 0:12' }) !== null);
      }
    },
  });
  const video = document.querySelector('video');
  if (video === null) throw new Error('Missing video');
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Play' })));
  Object.defineProperty(video, 'duration', { configurable: true, value: 60 });
  fireEvent.durationChange(video);
  expect(await screen.findByRole('button', { name: 'Go to 0:12' })).toBeTruthy();

  // Keep the timestamp present in B's first render so a stale button cannot hide behind loading.
  router.options.context.queryClient.setQueryData(
    lessonDiscussionQueryKey(lessonB, user('student').id),
    {
      pages: [page],
      pageParams: [null],
    },
  );
  await act(async () =>
    router.navigate({ to: '/learn/$', params: { _splat: `caption-course/${lessonB}` } }),
  );
  expect(seenInLessonB[0]).toBe(false);
  expect(seenInLessonB).not.toContain(true);
  expect(screen.getByText('0:12').tagName).toBe('TIME');
});

test('LD-P locks discussion pagination while the confirmed write refresh is paused', async () => {
  const initial = {
    id: '40000000-0000-4000-8000-000000000010',
    author: { displayName: 'Ada' },
    body: 'Cached comment',
    positionMs: null,
    createdAt: '2026-12-01T10:00:00Z',
    editedAt: null,
    removed: false,
    canEdit: true,
    canRemove: true,
  };
  const published = { ...initial, id: '40000000-0000-4000-8000-000000000011', body: 'New comment' };
  const next = { ...initial, id: '40000000-0000-4000-8000-000000000012', body: 'Next comment' };
  let wrote = false;
  const cursors: (string | undefined)[] = [];
  const { router } = await captionRouteFixture({
    readDiscussion: async (_lesson, cursor) => {
      cursors.push(cursor);
      const root = cursor !== undefined ? next : wrote ? published : initial;
      return {
        ok: true,
        value: {
          threads: [{ root, replies: [] }],
          nextCursor: cursor !== undefined ? null : wrote ? 'new-cursor' : 'old-cursor',
        },
      };
    },
    discussionWrites: {
      publish: async () => {
        wrote = true;
        onlineManager.setOnline(false);
        return { ok: true, value: published };
      },
    },
  });
  const client = router.options.context.queryClient;
  const key = lessonDiscussionQueryKey('30000000-0000-4000-8000-000000000001', user('student').id);
  try {
    const panel = within(screen.getByRole('region', { name: 'Discussion' }));
    await panel.findByText('Cached comment');
    const user = userEvent.setup();
    await user.type(panel.getByRole('textbox', { name: 'Comment' }), published.body);
    await user.click(panel.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(client.getQueryState(key)?.fetchStatus).toBe('paused'));
    const more = panel.getByRole('button', { name: 'Show more' });
    expect(more.getAttribute('aria-disabled')).toBe('true');
    await user.click(more);
    expect(cursors).toEqual([undefined]);
    act(() => onlineManager.setOnline(true));
    await within(panel.getByRole('list', { name: 'Discussion' })).findByText(published.body);
    await user.click(more);
    await panel.findByText(next.body);
    expect(cursors).toEqual([undefined, undefined, 'new-cursor']);
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});

function holdRequest() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const ldComment = {
  id: '40000000-0000-4000-8000-000000000010',
  author: { displayName: 'Ada' },
  body: 'An editable comment',
  positionMs: null,
  createdAt: '2026-12-01T10:00:00Z',
  editedAt: null,
  removed: false,
  canEdit: true,
  canRemove: true,
};

test('LD-11 publishes during a cold GET and waits for a fresh list before clearing the draft', async () => {
  const lessonId = '30000000-0000-4000-8000-000000000001';
  const url = `${apiOrigin()}/api/v1/learn/lessons/${lessonId}/comments`;
  const api = createApiDiscussionRepository();
  const initial = holdRequest();
  const refreshed = holdRequest();
  const oldResponse = holdRequest();
  const newComment = {
    ...ldComment,
    id: '40000000-0000-4000-8000-000000000011',
    body: 'Published during the initial read',
  };
  const requests: string[] = [];
  server.use(
    http.get(url, async () => {
      const first = requests.length === 0;
      requests.push('GET');
      if (first) {
        await initial.promise;
        oldResponse.resolve();
      } else {
        await refreshed.promise;
      }
      return HttpResponse.json({
        threads: [ldComment, ...(first ? [] : [newComment])].map((root) => ({ root, replies: [] })),
        nextCursor: null,
      });
    }),
    http.post(url, async ({ request }) => {
      requests.push('POST');
      expect(await request.json()).toMatchObject({ body: newComment.body });
      return HttpResponse.json(newComment, { status: 201 });
    }),
  );
  try {
    await captionRouteFixture({
      readDiscussion: api.list,
      discussionWrites: { publish: api.publish },
    });
    await waitFor(() => expect(requests).toEqual(['GET']));
    const panel = within(screen.getByRole('region', { name: 'Discussion' }));
    const draft = panel.getByRole('textbox');
    const human = userEvent.setup();
    await human.type(draft, newComment.body);
    await human.click(panel.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(requests).toEqual(['GET', 'POST', 'GET']));
    initial.resolve();
    await oldResponse.promise;
    expect(panel.getByDisplayValue(newComment.body)).toBe(draft);
    expect(draft.hasAttribute('readonly')).toBe(true);
    expect(panel.queryByText(newComment.body, { selector: 'article p' })).toBeNull();
    refreshed.resolve();
    const publishedCard = (
      await panel.findByText(newComment.body, { selector: 'article p' })
    ).closest('article');
    expect(publishedCard).not.toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(publishedCard);
      expect(panel.getByDisplayValue('')).toBe(draft);
    });
  } finally {
    initial.resolve();
    refreshed.resolve();
  }
});

test('LD-12 a rejected PATCH retains the edit draft, card error and discussion list', async () => {
  const api = createApiDiscussionRepository();
  const bodies: unknown[] = [];
  server.use(
    http.patch(`${apiOrigin()}/api/v1/learn/comments/${ldComment.id}`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(dependencyUnavailable, { status: 503 });
    }),
  );
  const another = { ...ldComment, id: 'other', body: 'Another visible thread' };
  await captionRouteFixture({
    readDiscussion: async () => ({
      ok: true,
      value: {
        threads: [ldComment, another].map((root) => ({ root, replies: [] })),
        nextCursor: null,
      },
    }),
    discussionWrites: { update: api.update },
  });
  const panel = within(screen.getByRole('region', { name: 'Discussion' }));
  const article = (await panel.findByText(ldComment.body)).closest('article');
  if (article === null) throw new Error('Missing comment card');
  const card = within(article);
  const human = userEvent.setup();
  await human.click(card.getByRole('button', { name: 'Edit' }));
  const editor = card.getByDisplayValue(ldComment.body);
  await human.clear(editor);
  await human.type(editor, 'Keep this edit');
  await human.click(card.getByRole('button', { name: 'Save' }));
  expect((await card.findByRole('alert')).textContent).toContain('The service is unavailable');
  expect(card.getByDisplayValue('Keep this edit')).toBe(editor);
  expect(panel.getByText(another.body)).toBeTruthy();
  expect(bodies).toEqual([{ body: 'Keep this edit' }]);
  await human.click(card.getByRole('button', { name: 'Close' }));
  expect(card.getByText(ldComment.body)).toBeTruthy();
});

test('LD-12 a held PATCH keeps Delete pending across lesson remounts', async () => {
  const lessonA = '30000000-0000-4000-8000-000000000001';
  const lessonB = '30000000-0000-4000-8000-000000000002';
  const initial = ldComment;
  let stored = initial;
  let deletes = 0;
  let release = () => {};
  const patch = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { router } = await captionRouteFixture({
    portalHost: createRoutePortalHost(),
    readDiscussion: async (lessonId) => ({
      ok: true,
      value: {
        threads: lessonId === lessonA ? [{ root: stored, replies: [] }] : [],
        nextCursor: null,
      },
    }),
    discussionWrites: {
      update: async ({ body }) => {
        await patch;
        stored = { ...initial, body };
        return { ok: true, value: stored };
      },
      remove: async () => {
        deletes += 1;
        return { ok: true, value: undefined };
      },
    },
  });
  const goTo = (lessonId: string) =>
    act(async () =>
      router.navigate({ to: '/learn/$', params: { _splat: `caption-course/${lessonId}` } }),
    );
  const user = userEvent.setup();
  const panel = () => within(screen.getByRole('region', { name: 'Discussion' }));
  try {
    await user.click(await panel().findByRole('button', { name: 'Edit' }));
    const editor = panel().getByDisplayValue(initial.body);
    await user.clear(editor);
    await user.type(editor, 'Held patch');
    await user.click(panel().getByRole('button', { name: 'Save' }));
    await goTo(lessonB);
    await panel().findByText('No comments yet.');
    await goTo(lessonA);
    const deleteButton = await panel().findByRole('button', { name: 'Delete' });
    expect(deleteButton.getAttribute('aria-disabled')).toBe('true');
    await user.click(deleteButton);
    expect(screen.queryByRole('dialog', { name: 'Delete this comment?' })).toBeNull();
    expect(deletes).toBe(0);
    release();
    await panel().findByText('Held patch');
    await waitFor(() => expect(deleteButton.getAttribute('aria-disabled')).toBeNull());
    await user.click(deleteButton);
    expect(screen.getByRole('dialog', { name: 'Delete this comment?' })).toBeTruthy();
  } finally {
    release();
  }
});

test('LD-12 a held DELETE keeps Edit pending across lesson remounts', async () => {
  const lessonA = '30000000-0000-4000-8000-000000000001';
  const lessonB = '30000000-0000-4000-8000-000000000002';
  const deletion = holdRequest();
  let deleted = false;
  let deletes = 0;
  let patches = 0;
  const { router } = await captionRouteFixture({
    portalHost: createRoutePortalHost(),
    readDiscussion: async (lessonId) => ({
      ok: true,
      value: {
        threads: lessonId === lessonA && !deleted ? [{ root: ldComment, replies: [] }] : [],
        nextCursor: null,
      },
    }),
    discussionWrites: {
      remove: async () => {
        deletes += 1;
        await deletion.promise;
        deleted = true;
        return { ok: true, value: undefined };
      },
      update: async () => {
        patches += 1;
        return { ok: true, value: ldComment };
      },
    },
  });
  const goTo = (lessonId: string) =>
    act(async () =>
      router.navigate({ to: '/learn/$', params: { _splat: `caption-course/${lessonId}` } }),
    );
  const human = userEvent.setup();
  const panel = () => within(screen.getByRole('region', { name: 'Discussion' }));
  try {
    await human.click(await panel().findByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Delete this comment?' }));
    await human.click(dialog.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deletes).toBe(1));
    await goTo(lessonB);
    await panel().findByText('No comments yet.');
    await goTo(lessonA);
    const edit = await panel().findByRole('button', { name: 'Edit' });
    expect(edit.getAttribute('aria-disabled')).toBe('true');
    await human.click(edit);
    expect(panel().queryByRole('button', { name: 'Save' })).toBeNull();
    expect(patches).toBe(0);
    deletion.resolve();
    await panel().findByText('No comments yet.');
    expect(patches).toBe(0);
  } finally {
    deletion.resolve();
  }
});

test('LD-O keeps an acknowledged deletion after sign-out and return until the viewer refresh succeeds', async () => {
  const lesson = '30000000-0000-4000-8000-000000000001';
  const comment = {
    id: '40000000-0000-4000-8000-000000000010',
    author: { displayName: 'Ada' },
    body: 'Deleted across sessions',
    positionMs: 2000,
    createdAt: '2026-12-01T10:00:00Z',
    editedAt: null,
    removed: false,
    canEdit: true,
    canRemove: true,
  };
  let removed = false;
  let refreshFails = true;
  let releaseAfterDelete = () => {};
  const afterDelete = new Promise<void>((resolve) => {
    releaseAfterDelete = resolve;
  });
  let release = () => {};
  const heldRefresh = new Promise<void>((resolve) => {
    release = resolve;
  });
  let hold = false;
  const { router } = await captionRouteFixture({
    portalHost: createRoutePortalHost(),
    readDiscussion: async () => {
      if (removed) await afterDelete;
      if (hold) await heldRefresh;
      if (removed && refreshFails) return { ok: false, error: { code: 'dependency_unavailable' } };
      return {
        ok: true,
        value: { threads: removed ? [] : [{ root: comment, replies: [] }], nextCursor: null },
      };
    },
    discussionWrites: {
      remove: async () => {
        removed = true;
        return { ok: true, value: undefined };
      },
    },
  });
  const client = router.options.context.queryClient;
  const key = lessonDiscussionQueryKey(lesson, user('student').id);
  const userAction = userEvent.setup();
  const panel = () => within(screen.getByRole('region', { name: 'Discussion' }));
  const deleteButton = () => panel().getByRole('button', { name: 'Delete' });
  try {
    await panel().findByText(comment.body);
    await userAction.click(deleteButton());
    const dialog = within(screen.getByRole('dialog', { name: 'Delete this comment?' }));
    const confirm = dialog.getByRole('button', { name: 'Delete' });
    await userAction.click(confirm);
    await screen.findByText('Comment removed');
    expect(client.getQueryState(key)?.fetchStatus).toBe('fetching');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(confirm);
    releaseAfterDelete();
    const refreshError = await panel().findByText('Discussion did not refresh.');
    await waitFor(() =>
      expect(document.activeElement === refreshError.closest('[role="alert"]')).toBe(true),
    );
    expect(panel().getByText('Comment removed')).toBeTruthy();

    await act(async () => {
      await router.navigate({ to: '/courses' });
      client.setQueryData(sessionQueryKey, null);
    });
    expect(screen.queryByRole('region', { name: 'Discussion' })).toBeNull();
    hold = true;
    await act(async () => {
      client.setQueryData(sessionQueryKey, user('student'));
      await router.navigate({ to: '/learn/$', params: { _splat: `caption-course/${lesson}` } });
    });
    await waitFor(() => expect(client.getQueryState(key)?.fetchStatus).toBe('fetching'));
    expect(await panel().findByText('Comment removed')).toBeTruthy();
    expect(panel().queryByRole('button', { name: 'Delete' })).toBeNull();
    release();
    await panel().findByText('Discussion did not refresh.');
    expect(panel().getByText('Comment removed')).toBeTruthy();
    refreshFails = false;
    await userAction.click(panel().getByRole('button', { name: 'Try again' }));
    await panel().findByText('No comments yet.');
    expect(panel().queryByText('Comment removed')).toBeNull();
  } finally {
    releaseAfterDelete();
    release();
  }
});

test.each([null, 'processing', 'failed'] as const)(
  'LD-10 non-ready %s hides the transcript and skips its request',
  async (videoState) => {
    const f = await captionRouteFixture({ videoState });
    expect(screen.queryByText('Caption uk')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull();
    expect(screen.queryByText(/no transcript|no subtitles/i)).toBeNull();
    expect(f.requests).toEqual([]);
    expect(document.querySelector('track')).toBeNull();
  },
);

const emptyLessonDocument = {
  schemaVersion: 1,
  locale: 'en',
  sections: [],
} satisfies LessonDocument;
const writtenLessonDocument = {
  ...emptyLessonDocument,
  sections: [
    {
      id: 'text',
      type: 'text',
      content: { blocks: [{ type: 'paragraph', spans: [{ text: 'Written material' }] }] },
    },
  ],
} satisfies LessonDocument;

test.each([
  { state: 'ready video', videoState: 'ready', document: emptyLessonDocument },
  { state: 'document lesson', videoState: null, document: writtenLessonDocument },
  { state: 'empty lesson', videoState: null, document: emptyLessonDocument },
  {
    state: 'bought lesson without video',
    videoState: null,
    document: emptyLessonDocument,
    paid: true,
  },
  {
    state: 'locked lesson',
    videoState: null,
    document: emptyLessonDocument,
    paid: true,
    locked: true,
  },
  { state: 'email gate', videoState: 'ready', document: emptyLessonDocument, emailVerified: false },
] as const)('LD-2/3 shows the course, lesson heading and page title for $state', async (row) => {
  const f = await captionRouteFixture({
    videoState: row.videoState,
    ...('paid' in row ? { paid: row.paid } : {}),
    ...('locked' in row ? { locked: row.locked } : {}),
    ...('emailVerified' in row ? { emailVerified: row.emailVerified } : {}),
    readDocument: async () => ({ ok: true, value: row.document }),
  });
  const heading = screen.getByRole('heading', { level: 1, name: 'Caption lesson' });
  expect(screen.getAllByRole('heading', { level: 1 })).toEqual([heading]);
  expect(heading.previousElementSibling?.textContent).toBe('Caption course');
  expect(documentTitle(f.router)).toBe('Caption lesson · Caption course — CourseForge');
  expect(screen.queryByText('This lesson has no video yet.')).toBeNull();

  if (row.state === 'document lesson') {
    expect(await screen.findByText('Written material')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull();
  }
  if (row.state === 'empty lesson' || row.state === 'bought lesson without video') {
    expect(await screen.findByText('Lesson materials are being prepared')).toBeTruthy();
  } else {
    expect(screen.queryByText('Lesson materials are being prepared')).toBeNull();
  }
});

test('LD-2 leaves materials blank while the document awaits a response and after a read failure', async () => {
  let release: (() => void) | undefined;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  const f = await captionRouteFixture({
    videoState: null,
    readDocument: async () => {
      await delayed;
      return { ok: false, error: { code: 'dependency_unavailable' } };
    },
  });
  const { learn, queryClient } = f.router.options.context;
  const lessonId = '30000000-0000-4000-8000-000000000001';
  const key = learn.lessonDocument(lessonId).queryKey;
  expect(queryClient.getQueryState(key)?.status).toBe('pending');
  expect(screen.queryByRole('region', { name: 'Lesson content' })).toBeNull();
  await act(async () => release?.());
  await waitFor(() => expect(queryClient.getQueryState(key)?.status).toBe('error'));
  expect(screen.queryByRole('region', { name: 'Lesson content' })).toBeNull();
});

test('LD-2 treats a document containing only a video slot as empty', async () => {
  await captionRouteFixture({
    videoState: null,
    readDocument: async () => ({
      ok: true,
      value: { ...emptyLessonDocument, sections: [{ id: 'video', type: 'video' }] },
    }),
  });
  expect(await screen.findByText('Lesson materials are being prepared')).toBeTruthy();
});

test.each(['ready', null] as const)(
  'LD-7 lays out the visible %s lesson sections as peers with separate headings',
  async (videoState) => {
    await captionRouteFixture({
      videoState,
      readDocument: async () => ({
        ok: true,
        value: videoState === 'ready' ? emptyLessonDocument : writtenLessonDocument,
      }),
    });
    const first = screen.getByRole('heading', { level: 1 }).parentElement;
    const names =
      videoState === 'ready'
        ? ['Lesson video', 'Transcript', 'Discussion', 'Your review', 'Reviews']
        : ['Lesson content', 'Discussion', 'Your review', 'Reviews'];
    for (const name of names) await screen.findByRole('heading', { level: 2, name });
    expect(
      [...(first?.parentElement?.children ?? [])]
        .slice(1, -1)
        .map((section) => section.querySelector('h2')?.textContent),
    ).toEqual(names);
  },
);

test('LD-10 shows exactly the Ukrainian empty-track message for ready media', async () => {
  await captionRouteFixture({
    locale: 'uk',
    read: async (lessonId) => ({
      ok: true,
      value: {
        lessonId,
        language: null,
        updatedAt: null,
        stale: false,
        segments: [],
        documents: [],
      },
    }),
  });
  const region = await screen.findByRole('region', { name: 'Транскрипт' });
  await waitFor(() =>
    expect(within(region).getByRole('status').textContent).toBe('Немає субтитрів для цієї доріжки'),
  );
});

test('LD-1 navigates from the open preview to the locked neighbour and its purchase screen', async () => {
  const student = user('student');
  const course = paidCourse();
  answerWith(student);
  const router = createTestRouter(
    `/learn/${course.slug}/30000000-0000-4000-8000-000000000092`,
    student,
    'uk',
    [],
    {},
    [],
    {},
    { getCourse: async () => ({ ok: true, value: course }) },
  );
  await router.load();
  renderRouter(router);
  const neighbours = screen.getByRole('navigation', { name: 'Навігація уроками' });
  expect(within(neighbours).getAllByRole('link')).toHaveLength(1);
  await userEvent.click(
    within(neighbours).getByRole('link', { name: /Попередній урок.*Locked first.*Після покупки/ }),
  );
  expect(await screen.findByRole('heading', { level: 1, name: 'Locked first' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Купити курс' })).toBeTruthy();
  expect(documentTitle(router)).toBe('Locked first · Paid Go — CourseForge');
  const lockedNeighbours = screen.getByRole('navigation', { name: 'Навігація уроками' });
  expect(within(lockedNeighbours).getAllByRole('link')).toHaveLength(1);
  expect(
    within(lockedNeighbours).getByRole('link', {
      name: /Наступний урок.*Open preview.*Відкритий урок/,
    }),
  ).toBeTruthy();
});

test('MS4 M4 locked lesson does not request or mount the transcript', async () => {
  const f = await captionRouteFixture({ locked: true });
  expect(f.requests).toEqual([]);
  expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull();
  expect(document.querySelector('video')).toBeNull();
});

test('MS4 M4 email gate does not request or mount the transcript', async () => {
  const f = await captionRouteFixture({ emailVerified: false });
  expect(f.requests).toEqual([]);
  expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull();
  expect(document.querySelector('video')).toBeNull();
});

test.each([
  [
    null,
    [
      { language: 'en', isDefault: true },
      { language: 'de', isDefault: false },
    ],
    'en',
  ],
  [
    'DE',
    [
      { language: 'en', isDefault: true },
      { language: 'de', isDefault: false },
    ],
    'de',
  ],
  [
    'fr',
    [
      { language: 'en', isDefault: false },
      { language: 'de', isDefault: false },
    ],
    'en',
  ],
] as const)(
  'MS4 predicted exact language before Play, remembered %s',
  async (remembered, tracks, language) => {
    const f = await captionRouteFixture({ remembered, tracks });
    expect(await screen.findByText(`Caption ${language}`)).toBeTruthy();
    expect(f.requests).toEqual([language]);
    expect(document.querySelector('track')).toBeNull();
    expect(document.querySelector('.lesson-player')?.getAttribute('data-caption-selection')).toBe(
      'pending',
    );
  },
);

test.each(['und', 'UND-x-original'])('MS4 %s does not request a transcript', async (language) => {
  const f = await captionRouteFixture({ tracks: [{ language, isDefault: true }] });
  expect(await screen.findByText('No subtitles for this audio track')).toBeTruthy();
  expect(f.requests).toEqual([]);
  expect(document.querySelector('track')).toBeNull();
});

test('MS4 foreign-language response is never rendered', async () => {
  const f = await captionRouteFixture({
    read: async () => ({
      ok: true,
      value: {
        lessonId: '30000000-0000-4000-8000-000000000001',
        language: 'de',
        updatedAt: null,
        stale: false,
        segments: [
          {
            id: '70000000-0000-4000-8000-000000000001',
            startMs: 0,
            endMs: 1000,
            text: 'Foreign text must not appear',
            documentIds: [],
          },
        ],
        documents: [],
      },
    }),
  });
  expect(await screen.findByText('No subtitles for this audio track')).toBeTruthy();
  expect(f.requests).toEqual(['en']);
  expect(screen.queryByText('Foreign text must not appear')).toBeNull();
  expect(document.querySelector('track')).toBeNull();
});

test('MS4 post-load pending does not fall back to prediction; confirmed language drives query and captions', async () => {
  const f = await captionRouteFixture();
  await screen.findByText('Caption en');
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(screen.queryByText('Caption en')).toBeNull());
  expect(
    within(screen.getByRole('region', { name: 'Transcript' })).getByRole('status').textContent,
  ).toBe('Loading');
  act(() => f.media.callbacks?.onCaptionSelection({ state: 'confirmed', language: 'DE' }));
  expect(await screen.findByText('Caption de')).toBeTruthy();
  expect(f.requests).toEqual(['en', 'de']);
  expect(document.querySelector('track')?.getAttribute('srclang')).toBe('de');
  act(() => f.media.callbacks?.onCaptionSelection({ state: 'pending' }));
  expect(screen.queryByText('Caption de')).toBeNull();
  expect(screen.queryByText('Caption en')).toBeNull();
  expect(document.querySelector('track')).toBeNull();
  act(() =>
    f.media.callbacks?.onCaptionSelection({ state: 'confirmed', language: 'und-x-original' }),
  );
  expect(await screen.findByText('No subtitles for this audio track')).toBeTruthy();
  expect(f.requests).toEqual(['en', 'de']);
});

test('MS4 SWITCHING requests ?language=de before confirmation while the panel and track stay gated', async () => {
  const urls: string[] = [];
  server.use(
    http.get(`${apiOrigin()}/api/v1/learn/lessons/:lessonId/transcript`, ({ request, params }) => {
      urls.push(request.url);
      const language = new URL(request.url).searchParams.get('language');
      return HttpResponse.json({
        lessonId: params.lessonId,
        language,
        updatedAt: null,
        stale: false,
        segments: [
          {
            id: '70000000-0000-4000-8000-000000000001',
            startMs: 0,
            endMs: 1000,
            text: `Wire caption ${language}`,
            documentIds: [],
          },
        ],
        documents: [],
      });
    }),
  );
  const f = await captionRouteFixture({
    read: createApiTranscriptRepository().getLessonTranscript,
  });
  await screen.findByText('Wire caption en');
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(screen.queryByText('Wire caption en')).toBeNull());
  // The adapter unit drives the real SWITCHING event; this boundary drives its callback payload.
  act(() => f.media.callbacks?.onCaptionSelection({ state: 'pending', requested: 'DE' }));
  await waitFor(() => expect(urls.some((url) => url.endsWith('?language=de'))).toBe(true));
  await waitFor(() =>
    expect(
      f.router.options.context.queryClient.getQueryState(
        lessonTranscriptQueryKey('30000000-0000-4000-8000-000000000001', 'de'),
      )?.status,
    ).toBe('success'),
  );
  const panel = within(screen.getByRole('region', { name: 'Transcript' }));
  expect(panel.getByRole('status').textContent).toBe('Loading');
  expect(screen.queryByText('Wire caption de')).toBeNull();
  expect(document.querySelector('track')).toBeNull();
  act(() => f.media.callbacks?.onCaptionSelection({ state: 'confirmed', language: 'DE' }));
  expect(await screen.findByText('Wire caption de')).toBeTruthy();
  expect(document.querySelector('track')?.getAttribute('srclang')).toBe('de');
  act(() =>
    f.media.callbacks?.onCaptionSelection({ state: 'pending', requested: 'UND-x-original' }),
  );
  expect(await screen.findByText('No subtitles for this audio track')).toBeTruthy();
  expect(urls).toHaveLength(2);
  expect(document.querySelector('track')).toBeNull();
});

test('MS4 same-language background refetch keeps de captions and panel search/follow state', async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reads = 0;
  let holdRefetch = false;
  const f = await captionRouteFixture({
    remembered: 'de',
    read: async (id, language) => {
      reads += 1;
      if (holdRefetch) await held;
      return {
        ok: true,
        value: {
          lessonId: id,
          language: language ?? null,
          updatedAt: null,
          stale: false,
          segments: [
            {
              id: '70000000-0000-4000-8000-000000000001',
              startMs: 0,
              endMs: 1000,
              text: 'Caption de',
              documentIds: [],
            },
          ],
          documents: [],
        },
      };
    },
  });
  await screen.findByText('Caption de');
  const queryKey = lessonTranscriptQueryKey('30000000-0000-4000-8000-000000000001', 'de');
  const client = f.router.options.context.queryClient;
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(f.media.callbacks).toBeDefined());
  await act(async () => {
    f.media.callbacks?.onCaptionSelection({ state: 'confirmed', language: 'de' });
  });
  await waitFor(() => expect(client.getQueryState(queryKey)?.fetchStatus).toBe('idle'));
  const search = await screen.findByRole('searchbox');
  const panel = screen.getByRole('region', { name: 'Transcript' });
  fireEvent.wheel(within(panel).getByRole('list'));
  expect(within(panel).getByRole('button', { name: 'Follow playback' })).toBeTruthy();
  fireEvent.change(search, { target: { value: 'Caption' } });
  const track = document.querySelector('track');
  expect(track?.getAttribute('srclang')).toBe('de');
  const beforeRefetch = reads;
  holdRefetch = true;
  let refetch: Promise<void> | undefined;
  act(() => {
    refetch = client.refetchQueries({ queryKey, exact: true });
  });
  try {
    await waitFor(() => expect(reads).toBe(beforeRefetch + 1));
    await waitFor(() => expect(client.getQueryState(queryKey)?.fetchStatus).toBe('fetching'));
    await act(async () => {});
    expect(screen.queryByText('Caption de')).toBeTruthy();
    expect(document.querySelector('track')).toBe(track);
    expect(within(panel).getByRole('searchbox')).toBe(search);
    expect(within(panel).getByDisplayValue('Caption')).toBe(search);
  } finally {
    await act(async () => {
      release();
      await refetch;
    });
  }
  expect(within(panel).getByDisplayValue('Caption')).toBe(search);
  fireEvent.change(search, { target: { value: '' } });
  expect(within(panel).getByRole('button', { name: 'Follow playback' })).toBeTruthy();
  expect(document.querySelector('track')).toBe(track);
});

test('MS4 error retry refetches the exact transcript without stopping the player', async () => {
  let fail = true;
  const f = await captionRouteFixture({
    read: async (id, language) =>
      fail
        ? { ok: false, error: { code: 'dependency_unavailable' } }
        : {
            ok: true,
            value: {
              lessonId: id,
              language: language ?? null,
              updatedAt: null,
              stale: false,
              segments: [
                {
                  id: '70000000-0000-4000-8000-000000000001',
                  startMs: 0,
                  endMs: 1000,
                  text: 'Recovered transcript',
                  documentIds: [],
                },
              ],
              documents: [],
            },
          },
  });
  expect(await screen.findByText('Could not load the transcript')).toBeTruthy();
  expect(document.querySelector('video')).toBeTruthy();
  fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Recovered transcript')).toBeTruthy();
  expect(f.requests).toEqual(['en', 'en']);
});

test('MS4 navigation uses fresh mounts and ignores late A callbacks after B loads', async () => {
  const f = await captionRouteFixture();
  await screen.findByText('Caption en');
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await act(async () => {});
  const old = f.media.callbacks;
  act(() => old?.onCaptionSelection({ state: 'confirmed', language: 'en' }));
  await screen.findByText('Caption en');
  // The adapter emits through its retained callback even if an event arrives after unmount.
  await act(async () => {
    await f.router.navigate({
      to: '/learn/$',
      params: { _splat: 'caption-course/30000000-0000-4000-8000-000000000002' },
    });
  });
  expect(await screen.findByText('Caption de')).toBeTruthy();
  expect(document.querySelector('track')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await act(async () => {});
  act(() => f.media.callbacks?.onCaptionSelection({ state: 'confirmed', language: 'fr' }));
  await screen.findByText('Caption fr');
  act(() => old?.onCaptionSelection({ state: 'confirmed', language: 'en' }));
  expect(screen.getByText('Caption fr')).toBeTruthy();
  expect(screen.queryByText('Caption de')).toBeNull();
  expect(screen.queryByText('Caption en')).toBeNull();
  await act(async () => {
    await f.router.navigate({
      to: '/learn/$',
      params: { _splat: 'caption-course/30000000-0000-4000-8000-000000000001' },
    });
  });
  expect(await screen.findByText('Caption en')).toBeTruthy();
  expect(document.querySelector('track')).toBeNull();
});

test('MS4 in-flight exact query stays loading after confirmation, until its matching response', async () => {
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const f = await captionRouteFixture({
    read: async (id, language) => {
      await held;
      return {
        ok: true,
        value: {
          lessonId: id,
          language: language?.toUpperCase() ?? null,
          updatedAt: null,
          stale: false,
          segments: [
            {
              id: '70000000-0000-4000-8000-000000000001',
              startMs: 0,
              endMs: 1000,
              text: 'Settled exact response',
              documentIds: [],
            },
          ],
          documents: [],
        },
      };
    },
  });
  await waitFor(() => expect(f.requests).toEqual(['en']));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  await act(async () => {});
  act(() => f.media.callbacks?.onCaptionSelection({ state: 'confirmed', language: 'en' }));
  expect(
    within(screen.getByRole('region', { name: 'Transcript' })).getByRole('status').textContent,
  ).toBe('Loading');
  expect(document.querySelector('track')).toBeNull();
  await act(async () => release?.());
  expect(await screen.findByText('Settled exact response')).toBeTruthy();
  expect(document.querySelector('track')?.getAttribute('srclang')).toBe('en');
});

function documentTitle(router: ReturnType<typeof createTestRouter>): string | undefined {
  return router.state.matches
    .flatMap((match) => match.meta ?? [])
    .flatMap((tag) => (tag?.title === undefined ? [] : [tag.title]))
    .at(-1);
}

test.each([
  ['/register', 'uk', 'Реєстрація — CourseForge'],
  ['/register', 'en', 'Sign up — CourseForge'],
  ['/password/forgot', 'uk', 'Відновлення пароля — CourseForge'],
  ['/login', 'en', 'Log in — CourseForge'],
  ['/', 'en', 'CourseForge — learning through practice'],
  ['/no-such-page', 'uk', 'Сторінку не знайдено — CourseForge'],
] satisfies [string, Locale, string][])(
  'S1-3 names the document at %s in %s',
  async (href, locale, title) => {
    answerWith(null);
    const router = createTestRouter(href, null, locale);

    await router.load();

    expect(documentTitle(router)).toBe(title);
  },
);

test('S1-3 names a route that throws notFound() as not found', async () => {
  const admin = user('admin');
  answerWith(admin);
  const router = createTestRouter('/admin/no-such-page', admin);

  await router.load();

  expect(documentTitle(router)).toBe('Сторінку не знайдено — CourseForge');
});

test('S1-3 names the analytics page in Ukrainian, not in English', async () => {
  const admin = user('admin');
  answerWith(admin);
  const router = createTestRouter('/admin/analytics', admin);

  await router.load();

  expect(documentTitle(router)).toBe('Аналітика — CourseForge');
});

test('S1-3 renames the document when the language is switched', async () => {
  answerWith(null);
  const router = createTestRouter('/register', null, 'uk');
  await router.load();
  renderRouter(router);
  expect(documentTitle(router)).toBe('Реєстрація — CourseForge');

  fireEvent.click(screen.getByRole('button', { name: 'EN' }));

  await waitFor(() => expect(documentTitle(router)).toBe('Sign up — CourseForge'));
});

describe('course page access (design-pass C3, plan §16 A1–A9 and the 401 rule)', () => {
  const course: CourseDetail = {
    id: '10000000-0000-4000-8000-0000000000c3',
    slug: 'access-course',
    title: 'Курс доступу',
    summary: 'Короткий опис',
    description: 'Опис',
    publishedAt: '2026-09-01T09:00:00Z',
    updatedAt: '2026-09-01T09:00:00Z',
    price: null,
    paid: false,
    lessonCount: 1,
    program: [{ title: 'Модуль', lessons: [{ title: 'Урок', isPreview: false }] }],
  };
  const unauthenticated = {
    ok: false,
    error: { code: 'authentication_required' },
  } as const;
  const signedInAs = (role: Role) => http.get(currentUserUrl, () => HttpResponse.json(user(role)));
  const box = () => screen.getByRole('complementary');

  function open(cachedSession: AuthenticatedUser | null, access: CourseAccessOverrides) {
    const router = createTestRouter(
      `/courses/${course.slug}`,
      cachedSession,
      'uk',
      [],
      {},
      [],
      {},
      {},
      transcriptStub,
      discussionStub,
      undefined,
      purchaseStub,
      { course, ...access },
    );
    return router;
  }

  it('reports an unreadable session and recovers on retry', async () => {
    let failing = true;
    server.use(
      http.get(currentUserUrl, () =>
        failing
          ? HttpResponse.json(dependencyUnavailable, { status: 503 })
          : HttpResponse.json(user('student')),
      ),
    );
    const router = open(null, {});
    router.options.context.queryClient.removeQueries({ queryKey: sessionQueryKey });
    renderRouter(router);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
    failing = false;
    await userEvent.click(within(box()).getByRole('button', { name: 'Спробувати ще раз' }));
    expect(await within(box()).findByRole('button', { name: 'Записатися' })).toBeTruthy();
  });

  it('a membership 401 with no session left turns the box into the guest sign-in', async () => {
    const router = open(user('student'), { membership: async () => unauthenticated });
    renderRouter(router);
    const signIn = await screen.findByRole('link', { name: 'Увійти, щоб записатися' });
    expect(signIn.getAttribute('href')).toBe('/login?returnTo=%2Fcourses%2Faccess-course');
  });

  it('a repeated membership 401 with a confirmed session stops after one repeat', async () => {
    server.use(signedInAs('student'));
    let reads = 0;
    const router = open(user('student'), {
      membership: async () => {
        reads += 1;
        return unauthenticated;
      },
    });
    renderRouter(router);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
    expect(reads).toBe(2);
    expect(within(box()).getByRole('button', { name: 'Спробувати ще раз' })).toBeTruthy();
  });

  it('an enrol 401 re-reads the session and offers sign-in on the same page', async () => {
    const router = open(user('student'), { enroll: async () => unauthenticated });
    renderRouter(router);
    await userEvent.click(await screen.findByRole('button', { name: 'Записатися' }));
    expect(await screen.findByRole('link', { name: 'Увійти, щоб записатися' })).toBeTruthy();
  });

  it('decides authorship from the owner-scoped editor read', async () => {
    server.use(signedInAs('instructor'));
    const owned = open(user('instructor'), {
      readDetail: async () => adminTree(user('instructor')),
    });
    const { unmount } = renderRouter(owned);
    expect(await screen.findByRole('heading', { name: 'Це ваш курс' })).toBeTruthy();
    unmount();

    const other = open(user('instructor'), {
      readDetail: async () => {
        throw new AuthoringQueryError({ code: 'course_forbidden' });
      },
    });
    const second = renderRouter(other);
    expect(await screen.findByRole('button', { name: 'Записатися' })).toBeTruthy();
    second.unmount();

    const failing = open(user('instructor'), {
      readDetail: async () => {
        throw new AuthoringQueryError({ code: 'dependency_unavailable' });
      },
    });
    renderRouter(failing);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Записатися' })).toBeNull();
  });

  it('a settled 401 failure stays settled on focus and reconnect until a manual retry', async () => {
    server.use(signedInAs('student'));
    let reads = 0;
    const router = open(user('student'), {
      membership: async () => {
        reads += 1;
        return unauthenticated;
      },
    });
    renderRouter(router);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
    expect(reads).toBe(2);
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(reads).toBe(2);
    // A manual retry opens a new cycle: one more read and one more repeat.
    await userEvent.click(within(box()).getByRole('button', { name: 'Спробувати ще раз' }));
    await waitFor(() => expect(reads).toBe(4));
  });

  it('membership and authorship share one session re-read per cycle', async () => {
    let sessionReads = 0;
    server.use(
      http.get(currentUserUrl, () => {
        sessionReads += 1;
        return HttpResponse.json(user('instructor'));
      }),
    );
    const router = open(user('instructor'), {
      membership: async () => unauthenticated,
      // Staggered after the membership cycle has finished its re-read, so only a shared budget
      // (not request de-duplication) keeps this at one.
      readDetail: async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        throw new AuthoringQueryError({ code: 'authentication_required' });
      },
    });
    renderRouter(router);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(sessionReads).toBe(1);
  });

  it('maps every authorship answer: 401 without a session, 404, invalid response', async () => {
    const lost = open(user('instructor'), {
      readDetail: async () => {
        throw new AuthoringQueryError({ code: 'authentication_required' });
      },
    });
    const first = renderRouter(lost);
    expect(await screen.findByRole('link', { name: 'Увійти, щоб записатися' })).toBeTruthy();
    first.unmount();

    server.use(signedInAs('instructor'));
    const missing = open(user('instructor'), {
      readDetail: async () => {
        throw new AuthoringQueryError({ code: 'course_not_found' });
      },
    });
    const second = renderRouter(missing);
    expect(await screen.findByRole('button', { name: 'Записатися' })).toBeTruthy();
    second.unmount();

    const invalid = open(user('instructor'), {
      readDetail: async () => {
        throw new AuthoringQueryError({ code: 'invalid_response' });
      },
    });
    renderRouter(invalid);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
  });

  it("never shows a previous viewer's membership, even when it answers late", async () => {
    const other: AuthenticatedUser = {
      ...user('student'),
      id: '40000000-0000-4000-8000-000000000009',
    };
    let releaseFirst: (() => void) | undefined;
    let calls = 0;
    const router = open(user('student'), {
      membership: async () => {
        calls += 1;
        if (calls === 1) {
          await new Promise<void>((resolve) => {
            releaseFirst = resolve;
          });
          return { ok: true, value: { member: true, state: 'active' } };
        }
        return { ok: true, value: { member: false, state: null } };
      },
    });
    renderRouter(router);
    await waitFor(() => expect(releaseFirst).toBeDefined());
    await act(async () => {
      router.options.context.queryClient.setQueryData(sessionQueryKey, other);
    });
    expect(await within(box()).findByRole('button', { name: 'Записатися' })).toBeTruthy();
    await act(async () => {
      releaseFirst?.();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.queryByRole('heading', { name: 'Ви учасник' })).toBeNull();
    expect(within(box()).getByRole('button', { name: 'Записатися' })).toBeTruthy();
  });

  it('buys from the course page once per press, names a refusal and never navigates late', async () => {
    const paidCourse: CourseDetail = {
      ...course,
      price: { minor: 189000, currency: 'UAH' },
      paid: true,
    };
    const order = {
      id: '90000000-0000-4000-8000-0000000000c3',
      courseId: paidCourse.id,
      amount: { minor: 189000, currency: 'UAH' },
      status: 'pending',
      createdAt: '2026-11-23T10:00:00Z',
      paidAt: null,
    } as const;
    let starts = 0;
    let release: ((result: Awaited<ReturnType<PurchaseRepository['start']>>) => void) | undefined;
    let membershipReads = 0;
    const purchase: PurchaseRepository = {
      ...purchaseStub,
      start: () => {
        starts += 1;
        return new Promise((resolve) => {
          release = resolve;
        });
      },
    };
    const router = createTestRouter(
      `/courses/${course.slug}`,
      user('student'),
      'uk',
      [],
      {},
      [],
      {},
      {},
      transcriptStub,
      discussionStub,
      undefined,
      purchase,
      {
        course: paidCourse,
        membership: async () => {
          membershipReads += 1;
          return { ok: true, value: { member: false, state: null } };
        },
      },
    );
    renderRouter(router);
    const buy = await within(await screen.findByRole('complementary')).findByRole('button', {
      name: 'Купити курс',
    });
    await userEvent.click(buy);
    await userEvent.click(buy);
    expect(starts).toBe(1);

    // The buyer leaves before the order exists: the late order does not pull them back.
    await act(async () => {
      await router.navigate({ to: '/courses' });
    });
    await act(async () => {
      release?.({ ok: true, value: order });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(router.state.location.pathname).toBe('/courses');

    // A refused purchase re-reads membership and says the course cannot be bought.
    await act(async () => {
      await router.navigate({ to: '/courses/$slug', params: { slug: course.slug } });
    });
    const readsBefore = membershipReads;
    purchase.start = async () => ({ ok: false, error: { code: 'course_already_owned' } });
    await userEvent.click(
      await within(await screen.findByRole('complementary')).findByRole('button', {
        name: 'Купити курс',
      }),
    );
    expect(await within(box()).findByRole('alert')).toBeTruthy();
    expect(within(box()).getByRole('alert').textContent).toBe('Цей курс зараз не можна купити.');
    await waitFor(() => expect(membershipReads).toBeGreaterThan(readsBefore));
  });

  it('a viewer who comes back starts a new cycle instead of reusing the old re-read', async () => {
    let sessionReads = 0;
    server.use(
      http.get(currentUserUrl, () => {
        sessionReads += 1;
        return HttpResponse.json(user('student'));
      }),
    );
    const other: AuthenticatedUser = {
      ...user('student'),
      id: '40000000-0000-4000-8000-000000000009',
    };
    let reads = 0;
    const router = open(user('student'), {
      membership: async () => {
        reads += 1;
        return unauthenticated;
      },
    });
    renderRouter(router);
    expect(await within(await screen.findByRole('complementary')).findByRole('alert')).toBeTruthy();
    expect([reads, sessionReads]).toEqual([2, 1]);
    const client = router.options.context.queryClient;
    await act(async () => {
      client.setQueryData(sessionQueryKey, other);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await act(async () => {
      client.setQueryData(sessionQueryKey, user('student'));
      // The earlier viewer's failed entry is cached; a fresh read is a new cycle.
      await client.resetQueries({ queryKey: enrollmentMembershipQueryKey(course.id) });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await waitFor(() => expect(sessionReads).toBeGreaterThanOrEqual(3));
  });

  it('a purchase 401 without a session turns the box into the guest sign-in', async () => {
    const paidCourse: CourseDetail = {
      ...course,
      price: { minor: 189000, currency: 'UAH' },
      paid: true,
    };
    const router = createTestRouter(
      `/courses/${course.slug}`,
      user('student'),
      'uk',
      [],
      {},
      [],
      {},
      {},
      transcriptStub,
      discussionStub,
      undefined,
      {
        ...purchaseStub,
        start: async () => ({ ok: false, error: { code: 'authentication_required' } }),
      },
      { course: paidCourse },
    );
    renderRouter(router);
    await userEvent.click(
      await within(await screen.findByRole('complementary')).findByRole('button', {
        name: 'Купити курс',
      }),
    );
    expect(await screen.findByRole('link', { name: 'Увійти, щоб купити' })).toBeTruthy();
  });

  it("never shows a previous instructor's authorship, even when it answers late", async () => {
    server.use(signedInAs('instructor'));
    const other: AuthenticatedUser = {
      ...user('instructor'),
      id: '40000000-0000-4000-8000-000000000008',
    };
    let release: (() => void) | undefined;
    let calls = 0;
    const router = open(user('instructor'), {
      readDetail: async () => {
        calls += 1;
        if (calls === 1) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          return adminTree(user('instructor'));
        }
        throw new AuthoringQueryError({ code: 'course_forbidden' });
      },
    });
    renderRouter(router);
    await waitFor(() => expect(release).toBeDefined());
    await act(async () => {
      router.options.context.queryClient.setQueryData(sessionQueryKey, other);
    });
    expect(await within(box()).findByRole('button', { name: 'Записатися' })).toBeTruthy();
    await act(async () => {
      release?.();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.queryByRole('heading', { name: 'Це ваш курс' })).toBeNull();
  });

  it('keys membership by viewer so another account never sees it', () => {
    const queries = open(null, {}).options.context.enrollment;
    const first = queries.membership(course.id, 'user-a').queryKey;
    const second = queries.membership(course.id, 'user-b').queryKey;
    expect(first).not.toEqual(second);
    // Invalidation by course still reaches every viewer's entry.
    expect(first.slice(0, 3)).toEqual([...enrollmentMembershipQueryKey(course.id)]);
  });
});

describe('moves inside the app (design-pass C3b, plan §17)', () => {
  const course: CourseDetail = {
    id: '10000000-0000-4000-8000-0000000000cb',
    slug: 'moving-course',
    title: 'Курс переходів',
    summary: 'Короткий опис',
    description: 'Опис',
    publishedAt: '2026-09-01T09:00:00Z',
    updatedAt: '2026-09-01T09:00:00Z',
    price: null,
    paid: false,
    lessonCount: 1,
    program: [{ title: 'Модуль', lessons: [{ title: 'Урок', isPreview: false }] }],
  };

  function open(href: string, access: CourseAccessOverrides) {
    return createTestRouter(
      href,
      null,
      'uk',
      [],
      {},
      [],
      {},
      {},
      transcriptStub,
      discussionStub,
      undefined,
      purchaseStub,
      access,
    );
  }

  it('R1 follows a React Aria link through the router, focus on the main region', async () => {
    const router = open(`/courses/${course.slug}`, { course });
    renderRouter(router);
    const back = await screen.findByRole('link', { name: '← Усі курси' });
    back.focus();
    await userEvent.click(back);
    await waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe('/courses'));
    await waitFor(() => expect(document.activeElement?.id).toBe('main'));
  });

  it('R4 keeps focus on a control that survives a move that changes only the search', async () => {
    const router = open(`/courses/${course.slug}`, { course });
    renderRouter(router);
    const back = await screen.findByRole('link', { name: '← Усі курси' });
    back.focus();
    await act(async () => {
      await router.navigate({ href: `/courses/${course.slug}?tab=1` });
    });
    expect(router.state.resolvedLocation?.search).toEqual({ tab: 1 });
    expect(document.activeElement).toBe(back);
  });

  it('R4 moves focus to the main region when nothing holds it after a search-only move', async () => {
    const router = open(`/courses/${course.slug}`, { course });
    renderRouter(router);
    await screen.findByRole('link', { name: '← Усі курси' });
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await act(async () => {
      await router.navigate({ href: `/courses/${course.slug}?tab=2` });
    });
    await waitFor(() => expect(document.activeElement?.id).toBe('main'));
  });

  it('R4 leaves the first load alone and moves focus once for two moves in a row', async () => {
    const router = open(`/courses/${course.slug}`, { course });
    renderRouter(router);
    await screen.findByRole('link', { name: '← Усі курси' });
    expect(document.activeElement?.id).not.toBe('main');
    const main = document.getElementById('main');
    if (main === null) throw new Error('main region is required');
    let focused = 0;
    main.addEventListener('focus', () => {
      focused += 1;
    });
    await act(async () => {
      void router.navigate({ to: '/courses' });
      await router.navigate({ href: `/courses/${course.slug}` });
    });
    await waitFor(() => expect(document.activeElement).toBe(main));
    expect(router.state.resolvedLocation?.pathname).toBe(`/courses/${course.slug}`);
    expect(focused).toBe(1);
  });

  it.each(['dependency_unavailable', 'invalid_response'] as const)(
    'R5 a %s course load shows the course failure with a full-reload retry',
    async (code) => {
      const router = open(`/courses/${course.slug}`, {
        getPublished: async () => ({ ok: false, error: { code } }),
      });
      renderRouter(router);
      const alert = await screen.findByRole('alert');
      expect(
        within(alert).getByRole('heading', { level: 1, name: 'Не вдалося завантажити курс' }),
      ).toBeTruthy();
      expect(
        within(alert).getByRole('link', { name: 'Спробувати ще раз' }).getAttribute('href'),
      ).toBe(`/courses/${course.slug}`);
      // A way out besides the retry, as on the course 404.
      expect(within(alert).getByRole('link', { name: 'Перейти до каталогу' })).toBeTruthy();
      expect(screen.queryByText('Не вдалося завантажити курси')).toBeNull();
    },
  );

  it('R5 shows the course loading state while a move waits for the course', async () => {
    let release: (() => void) | undefined;
    const router = open('/courses', {
      getPublished: async () => {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return { ok: true, value: course };
      },
    });
    renderRouter(router);
    await screen.findByRole('heading', { level: 1, name: 'Каталог курсів' });
    act(() => {
      void router.navigate({ href: `/courses/${course.slug}` });
    });
    expect((await screen.findByRole('status')).textContent).toBe('Завантажуємо курс');
    await act(async () => {
      release?.();
    });
    expect(await screen.findByRole('heading', { level: 1, name: course.title })).toBeTruthy();
  });

  it('R5 names a missing course as the site 404, in the page and in the tab title', async () => {
    const router = open('/courses', {});
    renderRouter(router);
    await screen.findByRole('heading', { level: 1, name: 'Каталог курсів' });
    await act(async () => {
      await router.navigate({ href: '/courses/no-such-course' });
    });
    expect(await screen.findByRole('heading', { level: 1, name: 'Курс не знайдено' })).toBeTruthy();
    const titles = router.state.matches.flatMap((match) =>
      (match.meta ?? []).flatMap((entry) =>
        entry !== undefined && 'title' in entry && typeof entry.title === 'string'
          ? [entry.title]
          : [],
      ),
    );
    expect(titles.at(-1)).toBe(pageTitle(createI18n('uk'), 'notFound'));
    // The way back is a router link now, not a plain anchor.
    await userEvent.click(screen.getByRole('link', { name: 'Перейти до каталогу' }));
    await waitFor(() => expect(router.state.resolvedLocation?.pathname).toBe('/courses'));
  });
});

test('C3b review: a lesson entry reads the course unless the continue redirect just read it; Back reads again', async () => {
  const student = user('student');
  const lessonA = '30000000-0000-4000-8000-0000000000a1';
  const lessonB = '30000000-0000-4000-8000-0000000000b1';
  const lesson = (id: string, title: string, position: number, clientSeq: number) => ({
    id,
    title,
    videoState: 'ready' as const,
    position,
    completed: false,
    clientSeq,
    audioTracks: [],
    isPreview: false,
    locked: false,
  });
  let reads = 0;
  const course = (): LearningCourse => ({
    id: '10000000-0000-4000-8000-0000000000c1',
    slug: 'fresh',
    title: 'Fresh course',
    summary: 'Practice',
    description: 'Learn.',
    status: 'published',
    updatedAt: '2026-09-01T00:00:00Z',
    price: null,
    continueLessonId: lessonA,
    modules: [
      {
        id: '20000000-0000-4000-8000-0000000000c1',
        title: 'Basics',
        // The server's position for lesson A grows as the viewer watches it.
        lessons: [lesson(lessonA, 'First', reads * 10, reads), lesson(lessonB, 'Second', 0, 0)],
      },
    ],
  });
  answerWith(student);
  const router = createTestRouter(
    '/learn/fresh',
    student,
    'en',
    [],
    {},
    [],
    {},
    {
      getCourse: async () => {
        reads += 1;
        return { ok: true, value: course() };
      },
    },
  );
  const client = router.options.context.queryClient;
  await router.load();
  renderRouter(router);
  // `/learn/fresh` redirects to its «continue» lesson with one read (P03 in playback.spec.ts).
  expect(await screen.findByRole('heading', { name: 'First' })).toBeTruthy();
  expect(reads).toBe(1);
  // Another lesson reads again.
  await act(async () => {
    await router.navigate({ to: '/learn/$', params: { _splat: `fresh/${lessonB}` } });
  });
  expect(await screen.findByRole('heading', { name: 'Second' })).toBeTruthy();
  expect(reads).toBe(2);
  // Back to the redirect's own entry: it still carries the redirect's mark, but the cache now
  // holds a later read, so it reads again (Codex review round 4).
  await act(async () => {
    router.history.back();
  });
  expect(await screen.findByRole('heading', { name: 'First' })).toBeTruthy();
  await waitFor(() => expect(reads).toBe(3));
  let cached = client.getQueryData<LearningCourse>(learningCourseQueryKey('fresh'));
  expect(cached?.modules[0]?.lessons[0]?.position).toBe(30);
  expect(cached?.modules[0]?.lessons[0]?.clientSeq).toBe(3);
  // Leaving a lesson sends `nav`; its refresh reaches the course the mounted lesson shows.
  await act(async () => {
    await refreshAfterHeartbeat(client, {
      slug: 'fresh',
      courseId: '10000000-0000-4000-8000-0000000000c1',
      reason: 'nav',
    });
  });
  await waitFor(() => expect(reads).toBe(4));
  cached = client.getQueryData<LearningCourse>(learningCourseQueryKey('fresh'));
  expect(cached?.modules[0]?.lessons[0]?.position).toBe(40);
  // A fast A → B → A with no Back reads on each entry.
  await act(async () => {
    await router.navigate({ to: '/learn/$', params: { _splat: `fresh/${lessonB}` } });
  });
  await act(async () => {
    await router.navigate({ to: '/learn/$', params: { _splat: `fresh/${lessonA}` } });
  });
  expect(await screen.findByRole('heading', { name: 'First' })).toBeTruthy();
  expect(reads).toBe(6);
});

test('C3b review: Back to the continue redirect entry reads again, even with nothing invalidated', async () => {
  const student = user('student');
  const lessonA = '30000000-0000-4000-8000-0000000000a2';
  let reads = 0;
  const course = (): LearningCourse => ({
    id: '10000000-0000-4000-8000-0000000000c2',
    slug: 'marked',
    title: 'Marked course',
    summary: 'Practice',
    description: 'Learn.',
    status: 'published',
    updatedAt: '2026-09-01T00:00:00Z',
    price: null,
    continueLessonId: lessonA,
    modules: [
      {
        id: '20000000-0000-4000-8000-0000000000c2',
        title: 'Basics',
        lessons: [
          {
            id: lessonA,
            title: 'Only',
            videoState: 'ready',
            position: reads * 10,
            completed: false,
            clientSeq: reads,
            audioTracks: [],
            isPreview: false,
            locked: false,
          },
        ],
      },
    ],
  });
  answerWith(student);
  const router = createTestRouter(
    '/learn/marked',
    student,
    'en',
    [],
    {},
    [],
    {},
    {
      getCourse: async () => {
        reads += 1;
        return { ok: true, value: course() };
      },
    },
  );
  const client = router.options.context.queryClient;
  await router.load();
  renderRouter(router);
  expect(await screen.findByRole('heading', { name: 'Only' })).toBeTruthy();
  expect(reads).toBe(1);
  // Leave the learning area: no course read there, and no invalidation (a heartbeat whose
  // response has not arrived). The entry's token was taken on the way in, so Back reads again
  // (Codex delta review).
  await act(async () => {
    await router.navigate({ to: '/courses' });
  });
  expect(client.getQueryState(learningCourseQueryKey('marked'))?.isInvalidated).toBe(false);
  await act(async () => {
    router.history.back();
  });
  expect(await screen.findByRole('heading', { name: 'Only' })).toBeTruthy();
  await waitFor(() => expect(reads).toBe(2));
});

test('C3b review: a continue token left untaken by an interrupted redirect does not survive the next navigation', async () => {
  const student = user('student');
  const lessonA = '30000000-0000-4000-8000-0000000000a3';
  let reads = 0;
  answerWith(student);
  const router = createTestRouter(
    '/courses',
    student,
    'en',
    [],
    {},
    [],
    {},
    {
      getCourse: async () => {
        reads += 1;
        return {
          ok: true,
          value: {
            id: '10000000-0000-4000-8000-0000000000c3',
            slug: 'interrupted',
            title: 'Interrupted course',
            summary: 'Practice',
            description: 'Learn.',
            status: 'published',
            updatedAt: '2026-09-01T00:00:00Z',
            price: null,
            continueLessonId: lessonA,
            modules: [
              {
                id: '20000000-0000-4000-8000-0000000000c3',
                title: 'Basics',
                lessons: [
                  {
                    id: lessonA,
                    title: 'Only lesson',
                    videoState: 'ready',
                    position: reads * 10,
                    completed: false,
                    clientSeq: reads,
                    audioTracks: [],
                    isPreview: false,
                    locked: false,
                  },
                ],
              },
            ],
          },
        };
      },
    },
  );
  const client = router.options.context.queryClient;
  await router.load();
  renderRouter(router);
  await screen.findByRole('heading', { level: 1, name: 'Course catalog' });
  // A redirect read the course and issued its token, but its lesson never loaded: the user
  // started another navigation, which is itself interrupted (not awaited, never resolved), and
  // then went Back to the redirect's entry (Codex delta review round 3).
  await client.fetchQuery(router.options.context.learn.course('interrupted'));
  expect(reads).toBe(1);
  const token = router.options.context.learn.continueReads.issue(`/learn/interrupted/${lessonA}`);
  act(() => {
    void router.navigate({ to: '/courses', search: { q: 'x' } });
  });
  // Back to the entry that carries the token: it was retired when that navigation started.
  await act(async () => {
    await router.navigate({
      to: '/learn/$',
      params: { _splat: `interrupted/${lessonA}` },
      state: { learningContinueRead: token },
    });
  });
  expect(await screen.findByRole('heading', { name: 'Only lesson' })).toBeTruthy();
  expect(reads).toBe(2);
});

describe('design-pass ACCT account routes', () => {
  const auth = (path: string) => `${apiOrigin()}/api/v1/auth/${path}`;
  const envelope = (code: string) => ({
    error: { code, message: 'x', requestId: 'c'.repeat(32) },
  });
  const unverified = (): AuthenticatedUser => ({ ...user('student'), emailVerified: false });

  /** The page itself: the shell header repeats «Увійти» and other links. */
  const page = () => within(screen.getByRole('main'));

  function renderStrict(router: ReturnType<typeof createTestRouter>) {
    return render(
      <StrictMode>
        <QueryClientProvider client={router.options.context.queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    );
  }

  test('ACCT-S2 sends one verify request under StrictMode and leads a viewer to learning', async () => {
    const verified = user('student');
    answerWith(verified);
    let posts = 0;
    server.use(
      http.post(auth('verify-email'), () => {
        posts += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = createTestRouter('/verify-email?token=one', verified);
    await router.load();
    renderStrict(router);
    expect(await page().findByRole('link', { name: 'До навчання' })).toBeTruthy();
    expect(page().getByRole('heading', { level: 1, name: 'Пошту підтверджено' })).toBeTruthy();
    expect(posts).toBe(1);
  });

  test('ACCT-S2 offers a guest the sign-in link after a verified link', async () => {
    answerWith(null);
    server.use(http.post(auth('verify-email'), () => new HttpResponse(null, { status: 204 })));
    const router = createTestRouter('/verify-email?token=one', null);
    await router.load();
    renderRouter(router);
    expect(await page().findByRole('link', { name: 'Увійти' })).toBeTruthy();
    expect(page().queryByRole('link', { name: 'До навчання' })).toBeNull();
  });

  test('ACCT-S4 treats a missing token as a failed link without a request, and resends for a guest', async () => {
    answerWith(null);
    const bodies: unknown[] = [];
    server.use(
      http.post(auth('verify-email'), () => {
        throw new Error('no token: the page must not ask the server');
      }),
      http.post(auth('resend-verification'), async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = createTestRouter('/verify-email', null);
    await router.load();
    renderRouter(router);
    const field = await page().findByLabelText('Електронна пошта');
    await userEvent.type(field, 'student@example.com');
    await userEvent.click(page().getByRole('button', { name: 'Надіслати лист знову' }));
    expect(await page().findByText(/Запит прийнято/)).toBeTruthy();
    expect(bodies).toEqual([{ email: 'student@example.com' }]);
  });

  test('ACCT-S3 tells a verified viewer that a used link changes nothing', async () => {
    const verified = user('student');
    answerWith(verified);
    server.use(
      http.post(auth('verify-email'), () =>
        HttpResponse.json(envelope('token_used'), { status: 410 }),
      ),
    );
    const router = createTestRouter('/verify-email?token=used', verified);
    await router.load();
    renderRouter(router);
    expect(
      await page().findByRole('heading', { level: 1, name: 'Пошту вже підтверджено' }),
    ).toBeTruthy();
  });

  test('ACCT-S4 offers a reload when the session cannot be read after a failed link', async () => {
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(dependencyUnavailable, { status: 503 })),
      http.post(auth('verify-email'), () =>
        HttpResponse.json(envelope('token_used'), { status: 410 }),
      ),
    );
    const router = createTestRouter('/verify-email?token=used', null);
    await router.load();
    renderRouter(router);
    expect(await page().findByRole('button', { name: 'Оновити сторінку' })).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Надіслати лист знову' })).toBeNull();
  });

  test('ACCT-V1 two resend surfaces send one request and each shows only its own result', async () => {
    const viewer = unverified();
    answerWith(viewer);
    let posts = 0;
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post(auth('verify-email'), () =>
        HttpResponse.json(envelope('token_used'), { status: 410 }),
      ),
      http.post(auth('resend-verification'), async () => {
        posts += 1;
        await gate;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = createTestRouter('/verify-email?token=used', viewer);
    await router.load();
    renderRouter(router);
    const banner = await screen.findByRole('complementary', { name: 'Підтвердження пошти' });
    const heading = await page().findByRole('heading', { level: 1, name: 'Посилання не працює' });
    const pageSection = heading.closest('section');
    if (pageSection === null) throw new Error('The verify page section is missing');
    const pageButton = await within(pageSection).findByRole('button', {
      name: 'Надіслати лист знову',
    });
    fireEvent.click(within(banner).getByRole('button', { name: 'Надіслати лист знову' }));
    fireEvent.click(pageButton);
    await waitFor(() => expect(posts).toBe(1));
    if (release === undefined) throw new Error('The resend gate was not initialized');
    release();
    expect(await within(banner).findByText(/Запит прийнято/)).toBeTruthy();
    expect(within(pageSection).queryByText(/Запит прийнято/)).toBeNull();
    expect(posts).toBe(1);
  });

  test('ACCT-V1 a resend refused for an ended session offers sign-in', async () => {
    const viewer = unverified();
    answerWith(viewer);
    server.use(
      http.post(auth('verify-email'), () =>
        HttpResponse.json(envelope('token_used'), { status: 410 }),
      ),
      http.post(auth('resend-verification'), () =>
        HttpResponse.json(authenticationRequired, { status: 401 }),
      ),
    );
    const router = createTestRouter('/verify-email?token=used', viewer);
    await router.load();
    renderRouter(router);
    const heading = await page().findByRole('heading', { level: 1, name: 'Посилання не працює' });
    const pageSection = heading.closest('section');
    if (pageSection === null) throw new Error('The verify page section is missing');
    await userEvent.click(
      await within(pageSection).findByRole('button', { name: 'Надіслати лист знову' }),
    );
    const alert = await within(pageSection).findByRole('alert');
    expect(alert.textContent).toContain('Сеанс завершився');
    expect(within(alert).getByRole('link', { name: 'Увійти' }).getAttribute('href')).toBe('/login');
  });

  test.each([
    [204, 'Пошту змінено', null],
    [409, 'Пошту не змінено', 'email_taken'],
    [410, 'Посилання не працює', 'token_used'],
  ] as const)('ACCT-E confirm-email answers %i with «%s»', async (status, heading, code) => {
    const viewer = user('student');
    answerWith(viewer);
    let posts = 0;
    server.use(
      http.post(auth('email/change/confirm'), () => {
        posts += 1;
        return code === null
          ? new HttpResponse(null, { status })
          : HttpResponse.json(envelope(code), { status });
      }),
    );
    const router = createTestRouter('/email/change/confirm?token=one', viewer);
    await router.load();
    renderStrict(router);
    expect(await page().findByRole('heading', { level: 1, name: heading })).toBeTruthy();
    expect(page().getByRole('link', { name: /Перейти до налаштувань|Налаштування/ })).toBeTruthy();
    expect(posts).toBe(1);
  });

  test('ACCT-S0 waits offline without sending the link, then verifies once online', async () => {
    const verified = user('student');
    answerWith(verified);
    let posts = 0;
    server.use(
      http.post(auth('verify-email'), () => {
        posts += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    onlineManager.setOnline(false);
    try {
      const router = createTestRouter('/verify-email?token=one', verified);
      await router.load();
      renderRouter(router);
      expect(await page().findByText("Чекаємо на з'єднання…")).toBeTruthy();
      expect(posts).toBe(0);
      act(() => onlineManager.setOnline(true));
      expect(await page().findByRole('link', { name: 'До навчання' })).toBeTruthy();
      expect(posts).toBe(1);
    } finally {
      onlineManager.setOnline(true);
    }
  });

  test('ACCT-S2 holds the action while the session read is paused offline', async () => {
    const verified = user('student');
    answerWith(verified);
    server.use(
      http.post(auth('verify-email'), () => {
        onlineManager.setOnline(false);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    try {
      const router = createTestRouter('/verify-email?token=one', verified);
      await router.load();
      renderRouter(router);
      expect(
        await page().findByRole('heading', { level: 1, name: 'Пошту підтверджено' }),
      ).toBeTruthy();
      expect(await page().findByText("Чекаємо на з'єднання…")).toBeTruthy();
      expect(page().queryByRole('link')).toBeNull();
      act(() => onlineManager.setOnline(true));
      expect(await page().findByRole('link', { name: 'До навчання' })).toBeTruthy();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  test('ACCT-S2 offers sign-in when the session read after 204 fails', async () => {
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(dependencyUnavailable, { status: 503 })),
      http.post(auth('verify-email'), () => new HttpResponse(null, { status: 204 })),
    );
    const router = createTestRouter('/verify-email?token=one', null);
    await router.load();
    renderRouter(router);
    expect(await page().findByRole('link', { name: 'Увійти' })).toBeTruthy();
  });

  test('ACCT-S2 leads a viewer whom the token did not verify to learning too (Л4)', async () => {
    const viewer = unverified();
    answerWith(viewer);
    server.use(http.post(auth('verify-email'), () => new HttpResponse(null, { status: 204 })));
    const router = createTestRouter('/verify-email?token=other', viewer);
    await router.load();
    renderRouter(router);
    expect(await page().findByRole('link', { name: 'До навчання' })).toBeTruthy();
  });

  test('ACCT-S5 retries a failure and a spent token on retry becomes a failed link', async () => {
    answerWith(null);
    const answers = [
      () => HttpResponse.json(dependencyUnavailable, { status: 503 }),
      () => HttpResponse.json(envelope('token_used'), { status: 410 }),
    ];
    server.use(
      http.post(auth('verify-email'), () => {
        const next = answers.shift();
        if (next === undefined) throw new Error('Unexpected third verify');
        return next();
      }),
    );
    const router = createTestRouter('/verify-email?token=one', null);
    await router.load();
    renderRouter(router);
    expect((await page().findByRole('alert')).textContent).toContain(
      'Можливо, пошту вже підтверджено.',
    );
    await userEvent.click(page().getByRole('button', { name: 'Спробувати ще раз' }));
    expect(
      await page().findByRole('heading', { level: 1, name: 'Посилання не працює' }),
    ).toBeTruthy();
    expect(await page().findByLabelText('Електронна пошта')).toBeTruthy();
  });

  test('ACCT-S5 has no retry for a refused origin', async () => {
    answerWith(null);
    server.use(
      http.post(auth('verify-email'), () =>
        HttpResponse.json(envelope('origin_forbidden'), { status: 403 }),
      ),
    );
    const router = createTestRouter('/verify-email?token=one', null);
    await router.load();
    renderRouter(router);
    expect(await page().findByRole('link', { name: 'На головну' })).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Спробувати ще раз' })).toBeNull();
  });

  test('ACCT-S4 keeps the guest field and its focus through a background session refresh', async () => {
    answerWith(null);
    let reads = 0;
    server.use(
      http.get(currentUserUrl, () => {
        reads += 1;
        return HttpResponse.json(authenticationRequired, { status: 401 });
      }),
    );
    const router = createTestRouter('/verify-email', null);
    await router.load();
    renderRouter(router);
    const field = await page().findByLabelText('Електронна пошта');
    await userEvent.type(field, 'student@');
    expect(document.activeElement).toBe(field);
    const before = reads;
    await act(() =>
      router.options.context.queryClient.invalidateQueries({ queryKey: sessionQueryKey }),
    );
    await waitFor(() => expect(reads).toBeGreaterThan(before));
    expect(page().getByLabelText('Електронна пошта')).toBe(field);
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe('student@');
  });

  test('ACCT-V1 a signed-in resend sends an empty body', async () => {
    const viewer = unverified();
    answerWith(viewer);
    const bodies: unknown[] = [];
    server.use(
      http.post(auth('verify-email'), () =>
        HttpResponse.json(envelope('token_used'), { status: 410 }),
      ),
      http.post(auth('resend-verification'), async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = createTestRouter('/verify-email?token=used', viewer);
    await router.load();
    renderRouter(router);
    const heading = await page().findByRole('heading', { level: 1, name: 'Посилання не працює' });
    const pageSection = heading.closest('section');
    if (pageSection === null) throw new Error('The verify page section is missing');
    await userEvent.click(
      await within(pageSection).findByRole('button', { name: 'Надіслати лист знову' }),
    );
    expect(await within(pageSection).findByText(/Запит прийнято/)).toBeTruthy();
    expect(bodies).toEqual([{}]);
  });

  test('ACCT-7 a second token is a new screen with its own request', async () => {
    const verified = user('student');
    answerWith(verified);
    const tokens: unknown[] = [];
    server.use(
      http.post(auth('verify-email'), async ({ request }) => {
        const body = await request.json();
        tokens.push(body);
        return typeof body === 'object' && body !== null && 'token' in body && body.token === 'one'
          ? HttpResponse.json(envelope('token_used'), { status: 410 })
          : new HttpResponse(null, { status: 204 });
      }),
    );
    const router = createTestRouter('/verify-email?token=one', verified);
    await router.load();
    renderStrict(router);
    expect(
      await page().findByRole('heading', { level: 1, name: 'Пошту вже підтверджено' }),
    ).toBeTruthy();
    await act(() => router.navigate({ to: '/verify-email', search: { token: 'two' } }));
    expect(
      await page().findByRole('heading', { level: 1, name: 'Пошту підтверджено' }),
    ).toBeTruthy();
    expect(tokens).toEqual([{ token: 'one' }, { token: 'two' }]);
  });

  test('ACCT-6 shows E2 and its action before the held session read returns', async () => {
    const viewer = user('student');
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held = false;
    let heldReads = 0;
    server.use(
      http.get(currentUserUrl, async () => {
        if (held) heldReads += 1;
        if (held) await gate;
        return HttpResponse.json(viewer);
      }),
      http.post(auth('email/change/confirm'), () => {
        held = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = createTestRouter('/email/change/confirm?token=one', viewer);
    await router.load();
    renderRouter(router);
    expect(await page().findByRole('heading', { level: 1, name: 'Пошту змінено' })).toBeTruthy();
    expect(page().getByRole('link', { name: 'Налаштування акаунта' })).toBeTruthy();
    // The 204 started a session read (V3), and E2 did not wait for it.
    await waitFor(() => expect(heldReads).toBe(1));
    if (release === undefined) throw new Error('The session gate was not initialized');
    release();
  });

  test('ACCT-6 E0 waits offline without sending the link', async () => {
    const viewer = user('student');
    answerWith(viewer);
    let posts = 0;
    server.use(
      http.post(auth('email/change/confirm'), () => {
        posts += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    onlineManager.setOnline(false);
    try {
      const router = createTestRouter('/email/change/confirm?token=one', viewer);
      await router.load();
      renderRouter(router);
      expect(await page().findByText("Чекаємо на з'єднання…")).toBeTruthy();
      expect(posts).toBe(0);
      act(() => onlineManager.setOnline(true));
      expect(await page().findByRole('heading', { level: 1, name: 'Пошту змінено' })).toBeTruthy();
      expect(posts).toBe(1);
    } finally {
      onlineManager.setOnline(true);
    }
  });

  test.each([
    ['/verify-email?token=one', 'verify-email'],
    ['/email/change/confirm?token=one', 'email/change/confirm'],
  ] as const)(
    'ACCT-7 two retry presses before a render on %s send one request',
    async (href, path) => {
      const viewer = user('student');
      answerWith(viewer);
      let posts = 0;
      let release: (() => void) | undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      server.use(
        http.post(auth(path), async () => {
          posts += 1;
          if (posts === 1) return HttpResponse.json(dependencyUnavailable, { status: 503 });
          await gate;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const router = createTestRouter(href, viewer);
      await router.load();
      renderRouter(router);
      const retry = await page().findByRole('button', { name: 'Спробувати ще раз' });
      // Both presses inside one act: React has not rendered the first one's pending state.
      act(() => {
        retry.click();
        retry.click();
      });
      await waitFor(() => expect(posts).toBe(2));
      if (release === undefined) throw new Error('The retry gate was not initialized');
      release();
      expect(await page().findByRole('heading', { level: 1 })).toBeTruthy();
      await waitFor(() =>
        expect(page().queryByRole('button', { name: 'Спробувати ще раз' })).toBeNull(),
      );
      expect(posts).toBe(2);
    },
  );

  test.each([
    ['verify-email', '/verify-email', 'Пошту підтверджено'],
    ['email/change/confirm', '/email/change/confirm', 'Пошту змінено'],
  ] as const)(
    'ACCT-7 a request left by an earlier visit to the same token does not hold the retry on %s',
    async (path, to, heading) => {
      const viewer = user('student');
      answerWith(viewer);
      let posts = 0;
      let release: (() => void) | undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      server.use(
        http.post(auth(path), async () => {
          posts += 1;
          if (posts === 1) {
            await gate;
            return HttpResponse.json(envelope('token_used'), { status: 410 });
          }
          if (posts === 2) return HttpResponse.json(dependencyUnavailable, { status: 503 });
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const router = createTestRouter(`${to}?token=one`, viewer);
      await router.load();
      renderRouter(router);
      await waitFor(() => expect(posts).toBe(1));
      await act(() => router.navigate({ to: '/courses' }));
      await act(() => router.navigate({ to, search: { token: 'one' } }));
      const retry = await page().findByRole('button', { name: 'Спробувати ще раз' });
      expect(posts).toBe(2);
      await userEvent.click(retry);
      expect(await page().findByRole('heading', { level: 1, name: heading })).toBeTruthy();
      expect(posts).toBe(3);
      if (release === undefined) throw new Error('The first request gate was not initialized');
      release();
    },
  );

  test('ACCT-V1 a dismissed banner stays dismissed only for that account', async () => {
    const first = unverified();
    answerWith(first);
    const router = createTestRouter('/courses', first);
    await router.load();
    renderRouter(router);
    const banner = await screen.findByRole('complementary', { name: 'Підтвердження пошти' });
    await userEvent.click(within(banner).getByRole('button', { name: 'Закрити' }));
    expect(screen.queryByRole('complementary', { name: 'Підтвердження пошти' })).toBeNull();
    const second = { ...first, id: '40000000-0000-4000-8000-000000000009' };
    answerWith(second);
    act(() => router.options.context.queryClient.setQueryData(sessionQueryKey, second));
    expect(await screen.findByRole('complementary', { name: 'Підтвердження пошти' })).toBeTruthy();
  });

  test('ACCT-V1 signing out drops the result, also for the same account signing in again', async () => {
    const viewer = unverified();
    answerWith(viewer);
    server.use(
      http.post(auth('resend-verification'), () =>
        HttpResponse.json(authenticationRequired, { status: 401 }),
      ),
    );
    const router = createTestRouter('/courses', viewer);
    await router.load();
    renderRouter(router);
    const banner = await screen.findByRole('complementary', { name: 'Підтвердження пошти' });
    await userEvent.click(within(banner).getByRole('button', { name: 'Надіслати лист знову' }));
    expect(await within(banner).findByText(/Сеанс завершився/)).toBeTruthy();
    act(() => router.options.context.queryClient.setQueryData(sessionQueryKey, null));
    await waitFor(() =>
      expect(screen.queryByRole('complementary', { name: 'Підтвердження пошти' })).toBeNull(),
    );
    act(() => router.options.context.queryClient.setQueryData(sessionQueryKey, viewer));
    expect(await screen.findByRole('complementary', { name: 'Підтвердження пошти' })).toBeTruthy();
    expect(screen.queryByText(/Сеанс завершився/)).toBeNull();
  });

  test('ACCT-V1 a resend result survives a visit to the admin surface', async () => {
    const admin = { ...user('admin'), emailVerified: false };
    answerWith(admin);
    server.use(
      http.post(auth('resend-verification'), () => new HttpResponse(null, { status: 204 })),
    );
    const router = createTestRouter('/courses', admin);
    await router.load();
    renderRouter(router);
    const banner = await screen.findByRole('complementary', { name: 'Підтвердження пошти' });
    await userEvent.click(within(banner).getByRole('button', { name: 'Надіслати лист знову' }));
    expect(await within(banner).findByText(/Запит прийнято/)).toBeTruthy();
    await act(() => router.navigate({ to: '/admin' }));
    await waitFor(() =>
      expect(screen.queryByRole('complementary', { name: 'Підтвердження пошти' })).toBeNull(),
    );
    await act(() => router.navigate({ to: '/courses' }));
    const back = await screen.findByRole('complementary', { name: 'Підтвердження пошти' });
    expect(within(back).getByText(/Запит прийнято/)).toBeTruthy();
  });

  test('ACCT-S5 reads the session after a failure, so a lost 204 updates the viewer', async () => {
    const viewer = unverified();
    let reads = 0;
    let verifiedNow = false;
    server.use(
      http.get(currentUserUrl, () => {
        reads += 1;
        return HttpResponse.json({ ...viewer, emailVerified: verifiedNow });
      }),
      http.post(auth('verify-email'), () => {
        verifiedNow = true;
        return HttpResponse.json(dependencyUnavailable, { status: 503 });
      }),
    );
    const router = createTestRouter('/verify-email?token=one', viewer);
    await router.load();
    const before = reads;
    renderRouter(router);
    expect(await page().findByRole('button', { name: 'Спробувати ще раз' })).toBeTruthy();
    await waitFor(() => expect(reads).toBeGreaterThan(before));
    await waitFor(() =>
      expect(screen.queryByRole('complementary', { name: 'Підтвердження пошти' })).toBeNull(),
    );
  });

  test('ACCT-V1 a resend result does not carry over to the next signed-in account', async () => {
    const first = unverified();
    answerWith(first);
    server.use(
      http.post(auth('resend-verification'), () => new HttpResponse(null, { status: 204 })),
    );
    const router = createTestRouter('/courses', first);
    await router.load();
    renderRouter(router);
    const banner = await screen.findByRole('complementary', { name: 'Підтвердження пошти' });
    await userEvent.click(within(banner).getByRole('button', { name: 'Надіслати лист знову' }));
    expect(await within(banner).findByText(/Запит прийнято/)).toBeTruthy();
    const second = {
      ...first,
      id: '40000000-0000-4000-8000-000000000009',
      email: 'next@example.test',
    };
    answerWith(second);
    act(() => router.options.context.queryClient.setQueryData(sessionQueryKey, second));
    await waitFor(() => expect(screen.queryByText(/Запит прийнято/)).toBeNull());
    expect(screen.getByRole('complementary', { name: 'Підтвердження пошти' })).toBeTruthy();
  });

  test('ACCT-6 has no retry for a refused origin', async () => {
    answerWith(user('student'));
    server.use(
      http.post(auth('email/change/confirm'), () =>
        HttpResponse.json(envelope('origin_forbidden'), { status: 403 }),
      ),
    );
    const router = createTestRouter('/email/change/confirm?token=one', user('student'));
    await router.load();
    renderRouter(router);
    expect(
      await page().findByRole('link', { name: 'Перейти до налаштувань акаунта' }),
    ).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Спробувати ще раз' })).toBeNull();
  });

  const enrollmentBody = {
    secret: 'A'.repeat(16),
    otpauthUri: 'otpauth://totp/CourseForge:test?secret=AAAAAAAAAAAAAAAA',
  };

  async function openSettings(viewer: AuthenticatedUser) {
    const router = createTestRouter('/settings/account', viewer);
    await router.load();
    renderRouter(router);
    await page().findByRole('heading', { level: 1, name: 'Налаштування акаунта' });
    return router;
  }

  test('ACCT-9 an uncertain confirm hides «Скасувати» and keeps it hidden after a 400', async () => {
    const viewer = user('student');
    answerWith(viewer);
    const answers = [
      () => HttpResponse.json(dependencyUnavailable, { status: 503 }),
      () => HttpResponse.json(envelope('invalid_request'), { status: 400 }),
    ];
    server.use(
      http.post(auth('2fa/enroll'), () => HttpResponse.json(enrollmentBody)),
      http.post(auth('2fa/confirm'), () => {
        const next = answers.shift();
        if (next === undefined) throw new Error('Unexpected third confirm');
        return next();
      }),
    );
    await openSettings(viewer);
    await userEvent.click(page().getByRole('button', { name: 'Увімкнути 2FA' }));
    await userEvent.type(
      await page().findByLabelText('Код автентифікатора або резервний код'),
      '123456',
    );
    await userEvent.click(page().getByRole('button', { name: 'Підтвердити 2FA' }));
    expect(await page().findByText(/Стан 2FA міг змінитися/)).toBeTruthy();
    expect(page().getByRole('button', { name: 'Оновити сторінку' })).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Скасувати' })).toBeNull();
    await userEvent.click(page().getByRole('button', { name: 'Підтвердити 2FA' }));
    await waitFor(() => expect(answers).toHaveLength(0));
    expect(await page().findByText('Перевірте введені дані.')).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Скасувати' })).toBeNull();
  });

  test('ACCT-9 a conflicting enroll asks for a reload', async () => {
    const viewer = user('student');
    answerWith(viewer);
    server.use(
      http.post(auth('2fa/enroll'), () =>
        HttpResponse.json(envelope('twofactor_already_enabled'), { status: 409 }),
      ),
    );
    await openSettings(viewer);
    await userEvent.click(page().getByRole('button', { name: 'Увімкнути 2FA' }));
    expect(await page().findByText(/Стан 2FA міг змінитися/)).toBeTruthy();
    expect(page().getByRole('button', { name: 'Оновити сторінку' })).toBeTruthy();
  });

  test.each([
    ['2fa/disable', 'Вимкнути 2FA', 503, 'dependency_unavailable', /Стан 2FA міг змінитися/],
    ['2fa/disable', 'Вимкнути 2FA', 409, 'twofactor_not_enabled', /Стан 2FA міг змінитися/],
    [
      '2fa/recovery-codes',
      'Резервні коди',
      503,
      'dependency_unavailable',
      /старі резервні коди вже не діють/,
    ],
    ['2fa/recovery-codes', 'Резервні коди', 409, 'twofactor_not_enabled', /Стан 2FA міг змінитися/],
    ['2fa/disable', 'Вимкнути 2FA', 401, 'recovery_code_invalid', /Резервний код неправильний/],
    [
      '2fa/recovery-codes',
      'Резервні коди',
      401,
      'invalid_credentials',
      /Поточний пароль неправильний/,
    ],
  ] as const)(
    'ACCT-9 %s in form «%s» answers %i %s with its own text',
    async (path, formName, status, code, text) => {
      const viewer = { ...user('student'), twoFactorEnabled: true };
      answerWith(viewer);
      server.use(http.post(auth(path), () => HttpResponse.json(envelope(code), { status })));
      await openSettings(viewer);
      const form = page().getByRole('form', { name: formName });
      for (const field of within(form).getAllByRole('textbox'))
        await userEvent.type(field, '123456');
      const password = form.querySelector('input[type="password"]');
      if (password instanceof HTMLInputElement) await userEvent.type(password, 'secret');
      await userEvent.click(
        within(form).getByRole('button', {
          name: formName === 'Резервні коди' ? 'Отримати нові резервні коди' : formName,
        }),
      );
      expect(await page().findByText(text)).toBeTruthy();
      expect(page().getByText('2FA увімкнено.')).toBeTruthy();
    },
  );

  test('ACCT-9 a write that finds the session ended publishes it and goes to sign-in', async () => {
    const viewer = user('student');
    answerWith(viewer);
    server.use(
      http.post(auth('password/change'), () =>
        HttpResponse.json(authenticationRequired, { status: 401 }),
      ),
    );
    const router = await openSettings(viewer);
    await userEvent.type(page().getByLabelText('Поточний пароль'), 'old');
    await userEvent.type(page().getByLabelText('Новий пароль'), 'new password');
    await userEvent.click(page().getByRole('button', { name: 'Змінити пароль' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.options.context.queryClient.getQueryData(sessionQueryKey)).toBeNull();
  });

  test('ACCT-9 two presses before a render send one password change and one 2FA action', async () => {
    const viewer = user('student');
    answerWith(viewer);
    let passwordPosts = 0;
    let enrollPosts = 0;
    server.use(
      http.post(auth('password/change'), async () => {
        passwordPosts += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post(auth('2fa/enroll'), () => {
        enrollPosts += 1;
        return HttpResponse.json(enrollmentBody);
      }),
    );
    await openSettings(viewer);
    await userEvent.type(page().getByLabelText('Поточний пароль'), 'old');
    await userEvent.type(page().getByLabelText('Новий пароль'), 'new password');
    const change = page().getByRole('button', { name: 'Змінити пароль' });
    fireEvent.click(change);
    fireEvent.click(change);
    const enable = page().getByRole('button', { name: 'Увімкнути 2FA' });
    fireEvent.click(enable);
    fireEvent.click(enable);
    expect(await page().findByText('Пароль змінено. Інші сеанси завершено.')).toBeTruthy();
    expect(await page().findByLabelText('Секрет для ручного налаштування')).toBeTruthy();
    expect(passwordPosts).toBe(1);
    expect(enrollPosts).toBe(1);
  });

  test('ACCT-V5a a conflicting 2FA confirm keeps «Скасувати» hidden after a later rejection', async () => {
    const viewer = user('student');
    answerWith(viewer);
    const answers = [
      () => HttpResponse.json(envelope('twofactor_already_enabled'), { status: 409 }),
      () => HttpResponse.json(envelope('invalid_credentials'), { status: 401 }),
    ];
    server.use(
      http.post(auth('2fa/enroll'), () =>
        HttpResponse.json({
          secret: 'A'.repeat(16),
          otpauthUri: 'otpauth://totp/CourseForge:test?secret=AAAAAAAAAAAAAAAA',
        }),
      ),
      http.post(auth('2fa/confirm'), () => {
        const next = answers.shift();
        if (next === undefined) throw new Error('Unexpected third confirm');
        return next();
      }),
    );
    const router = createTestRouter('/settings/account', viewer);
    await router.load();
    renderRouter(router);
    await userEvent.click(await page().findByRole('button', { name: 'Увімкнути 2FA' }));
    expect(await page().findByRole('button', { name: 'Скасувати' })).toBeTruthy();
    const field = page().getByLabelText('Код автентифікатора або резервний код');
    await userEvent.type(field, '123456');
    await userEvent.click(page().getByRole('button', { name: 'Підтвердити 2FA' }));
    expect(await page().findByText(/Стан 2FA міг змінитися/)).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Скасувати' })).toBeNull();
    await userEvent.click(page().getByRole('button', { name: 'Підтвердити 2FA' }));
    await waitFor(() => expect(answers).toHaveLength(0));
    expect(await page().findByText(/Стан 2FA міг змінитися/)).toBeTruthy();
    expect(page().queryByRole('button', { name: 'Скасувати' })).toBeNull();
  });
});

const ldReview = {
  id: '75000000-0000-4000-8000-000000000001',
  authorDisplayName: 'Ada',
  stars: 4,
  body: 'Review shown in the own panel',
  completedLessons: 1,
  totalLessons: 2,
  percent: 50,
  createdAt: '2026-10-01T09:00:00Z',
  editedAt: null,
};
const ldOtherReview = {
  ...ldReview,
  id: '75000000-0000-4000-8000-000000000002',
  body: 'Another learner review',
};

test('LD-11 (и) learning reviews use the session confirmed by the protected route on same-tab entry', async () => {
  const viewerB = { ...user('student'), id: '40000000-0000-4000-8000-000000000004' };
  const updatedA = { ...ldReview, body: 'Viewer A review updated on the server' };
  const courseId = '10000000-0000-4000-8000-000000000001';
  let currentViewer = user('student');
  const membershipReads: string[] = [];
  const { router } = await captionRouteFixture({
    videoState: null,
    courseAccess: {
      membership: async () => {
        membershipReads.push(currentViewer.id);
        return { ok: true, value: { state: 'active' } };
      },
    },
    reviewRepository: {
      ownReview: async () => ({
        ok: true,
        value: {
          eligibility: 'ok',
          review: currentViewer.id === viewerB.id ? ldOtherReview : ldReview,
        },
      }),
      listLearningReviews: async () => ({
        ok: true,
        value: {
          rating: null,
          nextCursor: null,
          items: [
            {
              ...(currentViewer.id === viewerB.id ? updatedA : ldReview),
              isOwn: currentViewer.id !== viewerB.id,
            },
            { ...ldOtherReview, isOwn: currentViewer.id === viewerB.id },
          ],
        },
      }),
    },
  });
  const client = router.options.context.queryClient;
  const list = () => within(screen.getByRole('region', { name: 'Reviews' }));
  await list().findByText(ldOtherReview.body);

  await act(async () => {
    await router.navigate({ to: '/courses' });
    client.setQueryData(sessionQueryKey, null);
  });
  currentViewer = viewerB;
  answerWith(viewerB);
  await act(async () => {
    await router.navigate({
      to: '/learn/$',
      params: { _splat: 'caption-course/30000000-0000-4000-8000-000000000001' },
    });
  });
  const own = within(screen.getByRole('region', { name: 'Your review' }));
  await own.findByText(ldOtherReview.body);
  expect(client.getQueryData(sessionQueryKey)).toEqual(viewerB);
  await list().findByText(updatedA.body);
  expect(list().queryByText(ldOtherReview.body)).toBeNull();
  expect(membershipReads).toContain(viewerB.id);
  expect(client.getQueryData(learningReviewsQueryKey(courseId, viewerB.id))).toBeDefined();
});

test('LD-W offline transport failures keep the submitted comment and review drafts in their forms', async () => {
  const lessonId = '30000000-0000-4000-8000-000000000001';
  const courseId = '10000000-0000-4000-8000-000000000001';
  const commentDraft = 'My offline comment';
  const reviewDraft = 'Keep this review while offline';
  const sent: unknown[] = [];
  const offline = async ({ request }: { request: Request }) => {
    sent.push(await request.json());
    return HttpResponse.error();
  };
  server.use(
    http.post(`${apiOrigin()}/api/v1/learn/lessons/${lessonId}/comments`, offline),
    http.put(`${apiOrigin()}/api/v1/learn/courses/${courseId}/review`, offline),
  );
  const { router } = await captionRouteFixture({
    discussionWrites: { publish: createApiDiscussionRepository().publish },
    reviewRepository: {
      ownReview: async () => ({ ok: true, value: { eligibility: 'ok', review: null } }),
      putReview: createApiCourseRepository().putReview,
    },
  });
  const discussion = within(screen.getByRole('region', { name: 'Discussion' }));
  const review = within(screen.getByRole('region', { name: 'Your review' }));
  const human = userEvent.setup();
  await discussion.findByText('No comments yet.');
  await human.click(await review.findByRole('radio', { name: '4 out of 5' }));
  await human.type(review.getByRole('textbox'), reviewDraft);
  await human.type(discussion.getByRole('textbox'), commentDraft);
  act(() => onlineManager.setOnline(false));
  try {
    await human.click(discussion.getByRole('button', { name: 'Publish' }));
    await discussion.findByText('The service is unavailable. Try again.');
    await human.click(review.getByRole('button', { name: 'Save' }));
    await review.findByRole('alert');
    expect(discussion.getByDisplayValue(commentDraft)).toBeTruthy();
    expect(review.getByDisplayValue(reviewDraft)).toBeTruthy();
    expect(review.getByRole('radio', { name: '4 out of 5' })).toHaveProperty('checked', true);
    const client = router.options.context.queryClient;
    expect(client.isMutating()).toBe(0);
    expect(sent).toEqual([
      { body: commentDraft, positionMs: null },
      { stars: 4, body: reviewDraft },
    ]);
    await act(async () => {
      onlineManager.setOnline(true);
      await client.resumePausedMutations();
    });
    expect(sent).toHaveLength(2);
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});

test.each([
  { action: 'reply', open: 'Reply', submit: 'Send', method: 'post' },
  { action: 'edit', open: 'Edit', submit: 'Save', method: 'patch' },
  { action: 'delete comment', open: 'Delete', submit: 'Delete', method: 'delete' },
  { action: 'report', open: null, submit: 'Report', method: 'post' },
  { action: 'delete review', open: 'Delete', submit: 'Delete', method: 'delete' },
] as const)(
  'LD-W an offline $action fails in place without replay on reconnect',
  async (scenario) => {
    const lessonId = '30000000-0000-4000-8000-000000000001';
    const courseId = '10000000-0000-4000-8000-000000000001';
    const reviewDeletion = scenario.action === 'delete review';
    const commentDeletion = scenario.action === 'delete comment';
    const comment =
      scenario.action === 'report' ? { ...ldComment, canEdit: false, canRemove: false } : ldComment;
    const discussionApi = createApiDiscussionRepository();
    if (discussionApi.report === undefined) throw new Error('Missing discussion report API');
    const portalHost = reviewDeletion || commentDeletion ? createRoutePortalHost() : undefined;
    const { router } = await captionRouteFixture({
      ...(portalHost === undefined ? {} : { portalHost }),
      readDiscussion: async () => ({
        ok: true,
        value: { threads: [{ root: comment, replies: [] }], nextCursor: null },
      }),
      discussionWrites: {
        publish: discussionApi.publish,
        update: discussionApi.update,
        remove: discussionApi.remove,
        report: discussionApi.report,
      },
      reviewRepository: {
        ownReview: async () => ({ ok: true, value: { eligibility: 'ok', review: ldReview } }),
        deleteReview: createApiCourseRepository().deleteReview,
      },
    });
    const human = userEvent.setup();
    const region = within(
      screen.getByRole('region', { name: reviewDeletion ? 'Your review' : 'Discussion' }),
    );
    const originalBody = reviewDeletion ? ldReview.body : comment.body;
    const original = await region.findByText(originalBody);
    const article = original.closest('article');
    if (article === null) throw new Error('Missing comment or review card');
    const card = within(article);
    if (scenario.open !== null) {
      await human.click(card.getByRole('button', { name: scenario.open }));
    }
    const dialog =
      reviewDeletion || commentDeletion
        ? await screen.findByRole('dialog', {
            name: reviewDeletion ? 'Delete review?' : 'Delete this comment?',
          })
        : undefined;
    const form = dialog === undefined ? card : within(dialog);
    const draft = 'Keep this offline draft';
    let expectedBody: unknown = null;
    let path = `/learn/comments/${comment.id}`;
    if (reviewDeletion) path = `/learn/courses/${courseId}/review`;
    if (scenario.action === 'report') path += '/reports';
    if (scenario.action === 'reply') {
      path = `/learn/lessons/${lessonId}/comments`;
      await human.type(form.getByRole('textbox', { name: 'Reply' }), draft);
      expectedBody = { body: draft, parentId: comment.id };
    }
    if (scenario.action === 'edit') {
      const editor = form.getByDisplayValue(comment.body);
      await human.clear(editor);
      await human.type(editor, draft);
      expectedBody = { body: draft };
    }
    const requests: unknown[] = [];
    server.use(
      http[scenario.method](`${apiOrigin()}/api/v1${path}`, async ({ request }) => {
        requests.push(request.body === null ? null : await request.json());
        return HttpResponse.error();
      }),
    );
    const client = router.options.context.queryClient;
    const cache = client.getMutationCache();
    const paused: boolean[] = [];
    const unsubscribe = cache.subscribe(({ mutation }) => {
      if (mutation !== undefined) paused.push(mutation.state.isPaused);
    });
    act(() => onlineManager.setOnline(false));
    try {
      await human.click(form.getByRole('button', { name: scenario.submit }));
      expect((await form.findByRole('alert')).textContent).toBe(
        reviewDeletion
          ? 'Could not delete the review, try again'
          : 'The service is unavailable. Try again.',
      );
      if (scenario.action === 'reply' || scenario.action === 'edit') {
        expect(form.getByDisplayValue(draft)).toBeTruthy();
      }
      if (scenario.action !== 'edit') {
        expect(card.getByText(originalBody).isConnected).toBe(true);
      }
      if (commentDeletion)
        expect(screen.getByRole('dialog', { name: 'Delete this comment?' }) === dialog).toBe(true);
      expect(
        cache.getAll().map(({ state }) => ({ status: state.status, isPaused: state.isPaused })),
      ).toEqual([{ status: 'error', isPaused: false }]);
      expect(paused).not.toContain(true);
      expect(requests).toEqual([expectedBody]);
      await act(async () => {
        onlineManager.setOnline(true);
        await client.resumePausedMutations();
      });
      expect(requests).toEqual([expectedBody]);
    } finally {
      unsubscribe();
      act(() => onlineManager.setOnline(true));
    }
  },
);

test('LD-P a review save replaces a pending cold list read', async () => {
  const oldRead = holdRequest();
  let reads = 0;
  let saved = false;
  try {
    await captionRouteFixture({
      reviewRepository: {
        ownReview: async () => ({
          ok: true,
          value: { eligibility: 'ok', review: saved ? ldReview : null },
        }),
        listLearningReviews: async () => {
          const first = ++reads === 1;
          if (first) await oldRead.promise;
          return {
            ok: true,
            value: {
              rating: null,
              items: [
                {
                  ...(first ? ldOtherReview : { ...ldOtherReview, body: 'Fresh list row' }),
                  isOwn: false,
                },
              ],
              nextCursor: null,
            },
          };
        },
        putReview: async () => {
          saved = true;
          return { ok: true, value: ldReview };
        },
      },
    });
    await waitFor(() => expect(reads).toBe(1));
    const own = within(screen.getByRole('region', { name: 'Your review' }));
    const list = within(screen.getByRole('region', { name: 'Reviews' }));
    const human = userEvent.setup();
    await human.click(await own.findByRole('radio', { name: '4 out of 5' }));
    await human.type(own.getByRole('textbox'), ldReview.body);
    await human.click(own.getByRole('button', { name: 'Save' }));
    await list.findByText('Fresh list row');
    await act(async () => oldRead.resolve());
    expect(list.getByText('Fresh list row')).toBeTruthy();
    expect(list.queryByText(ldOtherReview.body)).toBeNull();
    expect(reads).toBe(2);
  } finally {
    oldRead.resolve();
  }
});

test('LD-P locks review pagination on a paused DELETE refresh and resumes from the new cursor', async () => {
  let deleted = false;
  const cursors: (string | undefined)[] = [];
  const courseId = '10000000-0000-4000-8000-000000000001';
  const { router } = await captionRouteFixture({
    reviewRepository: {
      ownReview: async () => ({
        ok: true,
        value: { review: deleted ? null : ldReview, eligibility: 'ok' },
      }),
      listLearningReviews: async (_id, cursor) => {
        cursors.push(cursor);
        return {
          ok: true,
          value: {
            rating: null,
            items:
              cursor === undefined
                ? [
                    { ...ldOtherReview, isOwn: false },
                    ...(deleted ? [] : [{ ...ldReview, isOwn: true }]),
                  ]
                : [{ ...ldOtherReview, id: 'next-row', body: 'Next row after DELETE' }],
            nextCursor: cursor === undefined ? (deleted ? 'new-cursor' : 'old-cursor') : null,
          },
        };
      },
      deleteReview: async () => {
        deleted = true;
        onlineManager.setOnline(false);
        return { ok: true, value: undefined };
      },
    },
  });
  const viewer = user('student').id;
  const key = learningReviewsQueryKey(courseId, viewer);
  const client = router.options.context.queryClient;
  const list = within(screen.getByRole('region', { name: 'Reviews' }));
  const own = within(screen.getByRole('region', { name: 'Your review' }));
  const human = userEvent.setup();
  try {
    await own.findByText(ldReview.body);
    await list.findByText(ldOtherReview.body);
    expect(list.queryByText(ldReview.body)).toBeNull();
    const { queryClient, learn, acknowledgedDeletions } = router.options.context;
    const write = queryClient
      .getMutationCache()
      .build(
        queryClient,
        learn.deleteReview(queryClient, acknowledgedDeletions, user('student').id, courseId),
      );
    void write.execute(undefined);
    await waitFor(() => expect(client.getQueryState(key)?.fetchStatus).toBe('paused'));
    const more = list.getByRole('button', { name: 'Show more' });
    expect(more.getAttribute('aria-disabled')).toBe('true');
    expect(own.queryByText(ldReview.body)).toBeNull();
    await human.click(more);
    expect(cursors).toEqual([undefined]);
    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(more.getAttribute('aria-disabled')).not.toBe('true'));
    await human.click(more);
    await list.findByText('Next row after DELETE');
    expect(cursors).toEqual([undefined, undefined, 'new-cursor']);
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});

test('LD-O keeps a replaced review hidden after both GETs fail and reconciles on the first successful own GET', async () => {
  const courseId = '10000000-0000-4000-8000-000000000001';
  const replacement = {
    ...ldReview,
    id: 'replacement',
    body: 'Replacement written in another tab',
  };
  const recreated = { ...ldReview, id: 'recreated', body: 'Recreated after the delete' };
  let removeCount = 0;
  let readCount = 0;
  let release = () => {};
  const heldRead = new Promise<void>((resolve) => {
    release = resolve;
  });
  let failRead = true;
  const { router } = await captionRouteFixture({
    reviewRepository: {
      ownReview: async () => {
        readCount += 1;
        if (removeCount > 0) await heldRead;
        return removeCount > 0 && failRead
          ? { ok: false, error: { code: 'dependency_unavailable' } }
          : {
              ok: true,
              value: { review: removeCount > 0 ? recreated : ldReview, eligibility: 'ok' },
            };
      },
      listLearningReviews: async () =>
        removeCount > 0
          ? { ok: false, error: { code: 'dependency_unavailable' } }
          : {
              ok: true,
              value: {
                rating: null,
                nextCursor: null,
                items: [
                  { ...replacement, isOwn: true },
                  { ...ldOtherReview, isOwn: false },
                ],
              },
            },
      deleteReview: async () => {
        removeCount += 1;
        return { ok: true, value: undefined };
      },
    },
  });
  const own = within(screen.getByRole('region', { name: 'Your review' }));
  const list = within(screen.getByRole('region', { name: 'Reviews' }));
  const human = userEvent.setup();
  try {
    await own.findByText(ldReview.body);
    await list.findByText(ldOtherReview.body);
    const { queryClient, learn, acknowledgedDeletions } = router.options.context;
    const write = queryClient
      .getMutationCache()
      .build(
        queryClient,
        learn.deleteReview(queryClient, acknowledgedDeletions, user('student').id, courseId),
      );
    void write.execute(undefined);
    await waitFor(() => expect(readCount).toBe(2));
    expect(own.queryByText(ldReview.body)).toBeNull();
    expect(list.queryByText(replacement.body)).toBeNull();
    expect(list.getByText(ldOtherReview.body)).toBeTruthy();
    release();
    await own.findByText('Your review was deleted, but the panel could not be refreshed');
    await list.findByText('The review list could not be refreshed');
    failRead = false;
    await human.click(own.getByRole('button', { name: 'Try again' }));
    await own.findByText(recreated.body);
    expect(list.getByText(ldOtherReview.body)).toBeTruthy();
    expect(removeCount).toBe(1);
    expect(readCount).toBe(3);
    expect(router.options.context.acknowledgedDeletions.getSnapshot()).toBeGreaterThan(1);
  } finally {
    release();
  }
});

test.each([false, true])(
  'LD-11 acknowledges a successful %s PUT when the own read fails, then retries only GET',
  async (editing) => {
    let current = editing ? ldReview : null;
    let ownReads = 0;
    let writes = 0;
    let failOwnRead = false;
    const updated = { ...ldReview, body: 'Text committed by PUT on the server' };
    await captionRouteFixture({
      reviewRepository: {
        ownReview: async () => {
          ownReads += 1;
          return failOwnRead
            ? { ok: false, error: { code: 'dependency_unavailable' } }
            : { ok: true, value: { eligibility: 'ok', review: current } };
        },
        listLearningReviews: async () => ({
          ok: true,
          value: {
            rating: null,
            nextCursor: null,
            items: [
              { ...ldOtherReview, isOwn: false },
              ...(current === null ? [] : [{ ...current, isOwn: true }]),
            ],
          },
        }),
        putReview: async (_course, input) => {
          writes += 1;
          current = { ...updated, body: input.body };
          failOwnRead = true;
          return { ok: true, value: current };
        },
      },
    });
    const own = within(screen.getByRole('region', { name: 'Your review' }));
    const list = within(screen.getByRole('region', { name: 'Reviews' }));
    const human = userEvent.setup();
    await list.findByText(ldOtherReview.body);
    if (editing) await human.click(await own.findByRole('button', { name: 'Edit' }));
    else await human.click(await own.findByRole('radio', { name: '4 out of 5' }));
    const body = own.getByRole('textbox');
    await human.clear(body);
    await human.type(body, updated.body);
    await human.click(own.getByRole('button', { name: 'Save' }));
    await own.findByText('Your review was saved, but could not be displayed');
    expect(own.queryByText(ldReview.body)).toBeNull();
    expect(own.queryByRole('textbox')).toBeNull();
    expect(list.queryByText(updated.body)).toBeNull();
    expect(list.getByText(ldOtherReview.body)).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(own.getByRole('heading')));
    expect(ownReads).toBe(2);
    failOwnRead = false;
    await human.click(own.getByRole('button', { name: 'Try again' }));
    await own.findByText(updated.body);
    expect(writes).toBe(1);
    expect(ownReads).toBe(3);
  },
);

describe('CC-1 public program preview', () => {
  const student = user('student');
  const slug = 'preview-course';
  const path = `/courses/${slug}`;
  const learningPath = `/learn/${slug}`;
  const revA = '2026-09-01T09:00:00.123456Z';
  const revB = '2026-09-01T09:00:00.123457Z';
  const lessonIdA = '30000000-0000-4000-8000-0000000000a1';
  const lessonIdB = '30000000-0000-4000-8000-0000000000b1';
  const detail: CourseDetail = {
    id: '10000000-0000-4000-8000-0000000000c1',
    slug,
    title: 'Курс ревізії A',
    description: 'Опис',
    summary: 'Практика',
    updatedAt: revA,
    publishedAt: revA,
    price: { minor: 100, currency: 'UAH' },
    paid: true,
    program: [
      { title: 'Перший модуль', lessons: [{ title: 'Урок A', isPreview: true }] },
      { title: 'Другий модуль', lessons: [{ title: 'Урок B', isPreview: true }] },
    ],
  };
  function learningCourse(updatedAt: string, isPreview = true): LearningCourse {
    const lesson = (id: string, title: string) => ({
      id,
      title,
      isPreview,
      videoState: null,
      audioTracks: [],
      position: 0,
      completed: false,
      clientSeq: 0,
      locked: false,
    });
    return {
      ...detail,
      updatedAt,
      status: 'published',
      continueLessonId: lessonIdA,
      modules: [
        { id: 'm1', title: 'Перший модуль', lessons: [lesson(lessonIdA, 'Урок A')] },
        { id: 'm2', title: 'Другий модуль', lessons: [lesson(lessonIdB, 'Урок B')] },
      ],
    };
  }
  function open(
    href: string,
    getCourse: PlaybackRepository['getCourse'],
    access: CourseAccessOverrides = { course: detail },
    viewer: AuthenticatedUser | null = student,
  ) {
    if (viewer !== null) answerWith(viewer);
    return createTestRouter(
      href,
      viewer,
      'uk',
      [],
      {},
      [],
      {},
      { getCourse },
      transcriptStub,
      discussionStub,
      undefined,
      purchaseStub,
      access,
    );
  }

  test('passes the public link through the guest returnTo with both keys', async () => {
    const router = open(
      path,
      async () => {
        throw new Error('Guest should be sent to login before reading the learning course');
      },
      { course: detail },
      null,
    );
    renderRouter(router);
    const link = await screen.findByRole('link', { name: 'Урок B — безкоштовний урок' });
    const href = link.getAttribute('href');
    expect(href).toBe(`${learningPath}?preview=2&rev=${encodeURIComponent(revA)}`);
    await userEvent.click(link);
    await waitFor(() => {
      expect(router.state.resolvedLocation?.pathname).toBe('/login');
      expect(router.state.resolvedLocation?.search).toMatchObject({ returnTo: href });
    });
  });

  test('selects the matching preview across modules and reuses the course read once', async () => {
    let reads = 0;
    const router = open(`${learningPath}?preview=2&rev=${encodeURIComponent(revA)}`, async () => {
      reads += 1;
      return { ok: true, value: learningCourse(revA) };
    });
    renderRouter(router);
    expect(await screen.findByRole('heading', { level: 1, name: 'Урок B' })).toBeTruthy();
    expect(router.state.resolvedLocation?.href).toBe(`${learningPath}/${lessonIdB}`);
    expect(reads).toBe(1);
    await act(async () => router.navigate({ to: '/courses' }));
    await act(async () => router.history.back());
    expect(await screen.findByRole('heading', { level: 1, name: 'Урок B' })).toBeTruthy();
    expect(reads).toBe(2);
  });

  test.each([
    [`preview=1&rev=${encodeURIComponent(revB)}`, true],
    ['preview=1', true],
    [`rev=${encodeURIComponent(revA)}`, true],
    [`preview=3&rev=${encodeURIComponent(revA)}`, true],
    [`preview=abc&rev=${encodeURIComponent(revA)}`, true],
    [`preview=0&rev=${encodeURIComponent(revA)}`, true],
    [`preview=1.5&rev=${encodeURIComponent(revA)}`, true],
    [`preview=1&rev=${encodeURIComponent(revA)}`, false],
  ])(
    'shows changed recovery at the requested address (%s, isPreview=%s)',
    async (search, isPreview) => {
      const href = `${learningPath}?${search}`;
      const router = open(href, async () => ({ ok: true, value: learningCourse(revA, isPreview) }));
      renderRouter(router);
      expect(await screen.findByRole('heading', { name: 'Програма курсу змінилася' })).toBeTruthy();
      expect(router.state.resolvedLocation?.href).toBe(href);
      expect(screen.queryByRole('heading', { level: 1, name: 'Урок A' })).toBeNull();
      expect(screen.getByRole('link', { name: 'До сторінки курсу' }).getAttribute('href')).toBe(
        path,
      );
      if (isPreview) {
        expect(
          screen.getByRole('link', { name: 'Урок B · Другий модуль' }).getAttribute('href'),
        ).toBe(`${learningPath}/${lessonIdB}`);
      } else {
        expect(screen.getByText('Зараз у курсі немає безкоштовних уроків')).toBeTruthy();
      }
    },
  );

  test.each(['course_not_found', 'course_forbidden'] as const)(
    'recovers from %s even when only rev is present',
    async (code) => {
      const href = `${learningPath}?rev=${encodeURIComponent(revA)}`;
      const router = open(href, async () => ({ ok: false, error: { code } }));
      renderRouter(router);
      expect(await screen.findByRole('heading', { name: 'Курс більше недоступний' })).toBeTruthy();
      expect(router.state.resolvedLocation?.href).toBe(href);
      expect(screen.getByRole('link', { name: 'Перейти до каталогу' }).getAttribute('href')).toBe(
        '/courses',
      );
    },
  );

  test('keeps a dependency failure in the existing learning retry state', async () => {
    const router = open(`${learningPath}?preview=1`, async () => ({
      ok: false,
      error: { code: 'dependency_unavailable' },
    }));
    renderRouter(router);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Спробувати ще раз' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Курс більше недоступний' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Програма курсу змінилася' })).toBeNull();
  });

  test('Back overtakes a held recovery commit, preserving both caches', async () => {
    let detailReads = 0;
    let learningReads = 0;
    const router = open(
      path,
      async () => {
        learningReads += 1;
        return { ok: true, value: learningCourse(revB) };
      },
      {
        defaultViewTransition: true,
        getPublished: async () => {
          detailReads += 1;
          return { ok: true, value: detail };
        },
      },
    );
    const preload = rs.spyOn(router, 'preloadRoute');
    const client = router.options.context.queryClient;
    const detailKey = ['course', slug];
    const reviewsKey = ['course', slug, 'reviews'];
    client.setQueryDefaults(detailKey, { staleTime: 60_000 });
    let armed = false;
    let committedTransitions = 0;
    let held: (() => Promise<void>) | undefined;
    const descriptor = Object.getOwnPropertyDescriptor(document, 'startViewTransition');
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: (commit: () => Promise<void>) => ({
        updateCallbackDone: armed
          ? new Promise<void>((resolve, reject) => {
              armed = false;
              held = () => commit().then(resolve, reject);
            })
          : commit().then(() => {
              committedTransitions += 1;
            }),
      }),
    });
    try {
      const commits: Array<{ href: string | undefined; detail: unknown }> = [];
      renderRouter(router, () => {
        commits.push({
          href: router.state.resolvedLocation?.href,
          detail: client.getQueryData(detailKey),
        });
      });
      await screen.findByRole('heading', { name: detail.title });
      await waitFor(() => expect(client.getQueryData(reviewsKey)).toBeDefined());
      const reviews = client.getQueryData(reviewsKey);
      const link = screen.getByRole('link', { name: 'Урок A — безкоштовний урок' });
      const href = link.getAttribute('href');
      if (href === null) throw new Error('Missing preview href');

      await userEvent.hover(link);
      expect(preload).not.toHaveBeenCalled();

      // Exercise beforeLoad through preload separately. The component must not mount.
      await act(async () =>
        router.preloadRoute({
          to: '/learn/$',
          params: { _splat: slug },
          search: { preview: 1, rev: revA },
        }),
      );
      expect(learningReads).toBe(1);
      expect(client.getQueryData(detailKey)).toEqual(detail);

      armed = true;
      await userEvent.click(link);
      await waitFor(() => expect(held).toBeDefined());
      expect(learningReads).toBe(2);
      expect(client.getQueryData(detailKey)).toEqual(detail);
      expect(screen.queryByRole('heading', { name: 'Програма курсу змінилася' })).toBeNull();

      const beforeBack = committedTransitions;
      await act(async () => router.history.back());
      await waitFor(() => expect(committedTransitions).toBe(beforeBack + 1));
      await waitFor(() => expect(router.state.resolvedLocation?.href).toBe(path));
      await screen.findByRole('heading', { name: detail.title });
      await act(async () => held?.());
      expect(screen.queryByRole('heading', { name: 'Програма курсу змінилася' })).toBeNull();
      expect(detailReads).toBe(1);
      expect(client.getQueryData(detailKey)).toEqual(detail);
      expect(client.getQueryData(reviewsKey)).toBe(reviews);

      // The same preview can commit on a subsequent navigation. At the React commit (before
      // passive effects), the details are gone and the completed review pages are still cached.
      expect(router.routesById['/courses/$slug'].options.loader).toMatchObject({
        staleReloadMode: 'blocking',
      });
      commits.length = 0;
      await userEvent.click(screen.getByRole('link', { name: 'Урок A — безкоштовний урок' }));
      await screen.findByRole('heading', { name: 'Програма курсу змінилася' });
      expect(commits.find((commit) => commit.href === href)).toEqual({ href, detail: undefined });
      await userEvent.hover(screen.getByRole('link', { name: 'До сторінки курсу' }));
      expect(preload).toHaveBeenCalledTimes(1);
      expect(client.getQueryData(reviewsKey)).toBe(reviews);
    } finally {
      preload.mockRestore();
      if (descriptor === undefined) Reflect.deleteProperty(document, 'startViewTransition');
      else Object.defineProperty(document, 'startViewTransition', descriptor);
    }
  });
});

const workspaceCourse = '10000000-0000-4000-8000-000000000001';
const secondWorkspaceCourse = '10000000-0000-4000-8000-000000000002';
const workspacePath = `/teach/courses/${workspaceCourse}`;
const workspaceParticipant = {
  userId: '50000000-0000-4000-8000-000000000001',
  displayName: 'Марія',
  state: 'blocked',
  enrolledAt: '2026-10-07T10:00:00Z',
  progressPercent: 0,
} as const;
const reportedComment = {
  kind: 'comment',
  openReports: 1,
  authorBlocked: false,
  review: null,
  comment: {
    id: 'c1',
    lessonId: 'l1',
    lessonTitle: 'Основи',
    parentId: null,
    author: { displayName: 'Марія' },
    body: 'Коментар до уроку',
    positionMs: null,
    createdAt: '2026-12-01T00:00:00Z',
    editedAt: null,
    removed: false,
  },
} satisfies ModerationQueueItem;
const emptyWorkspaceQueue = { ok: true, value: { items: [], nextCursor: null } } as const;
const reportedWorkspaceQueue = {
  ok: true,
  value: { items: [reportedComment], nextCursor: null },
} as const;

function createWorkspaceRouter(
  suffix = '',
  teach: Partial<TeachRepository> = {},
  enrollment: Partial<EnrollmentRepository> = {},
  role: 'instructor' | 'admin' = 'instructor',
  detail?: CourseTree,
  language: 'uk' | 'en' = 'uk',
) {
  const actor = user(role);
  answerWith(actor);
  return createTestRouter(
    workspacePath + suffix,
    actor,
    language,
    [],
    {},
    [],
    {},
    {},
    undefined,
    undefined,
    undefined,
    undefined,
    {
      ...(detail ? { readDetail: async () => detail } : {}),
      workspace: {
        teach: {
          listModerationQueue: async () => emptyWorkspaceQueue,
          listCourseComments: async () => ({
            ok: true,
            value: { comments: [], nextCursor: null },
          }),
          ...teach,
        },
        enrollment: {
          roster: async () => ({
            ok: true,
            value: { entries: [workspaceParticipant], nextCursor: null },
          }),
          ...enrollment,
        },
      },
    },
  );
}

async function setWorkspaceTab(router: ReturnType<typeof createWorkspaceRouter>, tab: string) {
  await act(async () => {
    router.history.replace(`${workspacePath}?tab=${tab}`);
  });
  await waitFor(() => expect(router.state.resolvedLocation?.searchStr).toBe(`?tab=${tab}`));
}

function workspaceTab(name: string) {
  return screen.getByRole('tab', { name: (label) => label.replace(/\s*\d+\+?$/, '') === name });
}

async function openParticipantReport() {
  const trigger = await screen.findByRole('button', { name: /^Поскаржитися · Марія/ });
  await userEvent.click(trigger);
  return screen.getByRole('dialog', { name: 'Скарга на учасника' });
}

test.each(['?tab=wrong', '?tab=reports&tab=reports', ''])(
  'T1 resolves %s from the first queue page with one replace and keeps the default on refresh',
  async (suffix) => {
    const queue = deferred<Awaited<ReturnType<TeachRepository['listModerationQueue']>>>();
    const router = createWorkspaceRouter(suffix, {
      listModerationQueue: rs
        .fn()
        .mockImplementationOnce(() => queue.promise)
        .mockResolvedValue(emptyWorkspaceQueue),
    });
    const changes: string[] = [];
    const unsubscribe = router.history.subscribe(({ action }) => changes.push(action.type));
    await router.load();
    renderRouter(router, undefined, createRoutePortalHost());
    expect(
      within(screen.getByRole('tablist'))
        .getAllByRole('tab')
        .map((tab) => tab.textContent?.replace(/\s*\d+\+?$/, '')),
    ).toEqual(['Скарги', 'Учасники', 'Коментарі', 'Програма']);
    expect(screen.getByText('Завантажуємо чергу…')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Черга модерації' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Учасники' })).toBeNull();

    await act(async () => queue.resolve(reportedWorkspaceQueue));
    expect(await screen.findByText('Коментар до уроку')).toBeTruthy();
    expect(workspaceTab('Скарги').getAttribute('aria-selected')).toBe('true');
    expect(router.history.location.search).toBe('?tab=reports');
    expect(changes).toEqual(['REPLACE']);

    await act(async () => {
      await router.options.context.queryClient.invalidateQueries({
        queryKey: teachModerationQueueQueryKey(workspaceCourse),
      });
    });
    expect(await screen.findByText('Відкритих скарг немає.')).toBeTruthy();
    expect(changes).toEqual(['REPLACE']);
    expect(workspaceTab('Скарги').getAttribute('aria-selected')).toBe('true');
    unsubscribe();
  },
);

test('T1 uses a cached empty page immediately and leaves the selection stable after revalidation', async () => {
  const refresh = deferred<typeof reportedWorkspaceQueue>();
  const router = createWorkspaceRouter('', { listModerationQueue: () => refresh.promise });
  router.options.context.queryClient.setQueryData(teachModerationQueueQueryKey(workspaceCourse), {
    pages: [emptyWorkspaceQueue.value],
    pageParams: [undefined],
  });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  expect(await screen.findByRole('heading', { name: 'Учасники' })).toBeTruthy();
  expect(router.history.location.search).toBe('?tab=participants');
  await act(async () => refresh.resolve(reportedWorkspaceQueue));
  expect(workspaceTab('Учасники').getAttribute('aria-selected')).toBe('true');
});

test('T1 uses reports for a settled queue failure and exposes the retry', async () => {
  const router = createWorkspaceRouter('', {
    listModerationQueue: async () => ({ ok: false, error: { code: 'dependency_unavailable' } }),
  });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  const queue = await screen.findByRole('region', { name: 'Черга модерації' });
  expect(within(queue).getByRole('alert')).toBeTruthy();
  expect(within(queue).getByRole('button', { name: 'Спробувати ще раз' })).toBeTruthy();
  expect(router.history.location.search).toBe('?tab=reports');
});

test.each(['reports', 'program'])(
  'T1 selecting %s before settlement wins and uses replace',
  async (tab) => {
    const queue = deferred<typeof emptyWorkspaceQueue>();
    const router = createWorkspaceRouter('', { listModerationQueue: () => queue.promise });
    const changes: string[] = [];
    const unsubscribe = router.history.subscribe(({ action }) => changes.push(action.type));
    await router.load();
    renderRouter(router, undefined, createRoutePortalHost());
    const target = workspaceTab(tab === 'reports' ? 'Скарги' : 'Програма');
    if (tab === 'reports') {
      const keyboard = userEvent.setup();
      expect(target.tabIndex).toBe(0);
      target.focus();
      await keyboard.keyboard('{Enter}');
    } else {
      await userEvent.click(target);
    }
    await waitFor(() => expect(target.getAttribute('aria-selected')).toBe('true'));
    await act(async () => queue.resolve(emptyWorkspaceQueue));
    expect(router.history.location.search).toBe(`?tab=${tab}`);
    expect(changes).toEqual(['REPLACE']);
    expect(screen.queryByRole('region', { name: 'Учасники' })).toBeNull();
    unsubscribe();
  },
);

test('T1 resolves another course independently and ignores a result from the course just left', async () => {
  const queue = deferred<typeof reportedWorkspaceQueue>();
  const router = createWorkspaceRouter('', {
    listModerationQueue: (id) =>
      id === workspaceCourse ? queue.promise : Promise.resolve(emptyWorkspaceQueue),
  });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  expect(screen.getByText('Завантажуємо чергу…')).toBeTruthy();

  await act(async () => {
    await router.navigate({
      to: '/teach/courses/$courseId',
      params: { courseId: secondWorkspaceCourse },
    });
    queue.resolve(reportedWorkspaceQueue);
  });
  await waitFor(() =>
    expect(router.history.location.href).toBe(
      `/teach/courses/${secondWorkspaceCourse}?tab=participants`,
    ),
  );
  expect(workspaceTab('Учасники').getAttribute('aria-selected')).toBe('true');
});

test('T1 unmounts an unsubmitted dialog on a committed search change and focuses the chosen tab', async () => {
  const reportStudent = rs.fn<EnrollmentRepository['reportStudent']>();
  const router = createWorkspaceRouter('?tab=participants', {}, { reportStudent });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  await openParticipantReport();
  await setWorkspaceTab(router, 'comments');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Учасники' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Коментарі курсу' }).getAttribute('tabindex')).toBe(
    '-1',
  );
  await waitFor(() => expect(document.activeElement).toBe(workspaceTab('Коментарі')));
  expect(reportStudent).not.toHaveBeenCalled();
});

test.each(['success', 'failure', 'generic failure'])(
  'T1 announces a detached report %s above the panels without stealing tab focus',
  async (result) => {
    const report = deferred<Awaited<ReturnType<EnrollmentRepository['reportStudent']>>>();
    const router = createWorkspaceRouter(
      '?tab=participants',
      {},
      {
        reportStudent: () => report.promise,
      },
    );
    await router.load();
    renderRouter(router, undefined, createRoutePortalHost());
    const dialog = await openParticipantReport();
    await userEvent.type(within(dialog).getByRole('textbox'), 'Причина для модерації');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
    await setWorkspaceTab(router, 'comments');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(workspaceTab('Коментарі')));
    if (result !== 'success') {
      await userEvent.click(workspaceTab('Учасники'));
      expect(await screen.findByRole('heading', { name: 'Учасники' })).toBeTruthy();
    }
    const tab = workspaceTab(result === 'success' ? 'Коментарі' : 'Учасники');
    await act(async () =>
      report.resolve(
        result === 'success'
          ? { ok: true, value: undefined }
          : {
              ok: false,
              error: {
                code: result === 'failure' ? 'report_already_open' : 'dependency_unavailable',
              },
            },
      ),
    );
    const message = await screen.findByText(
      result === 'success'
        ? 'Скаргу надіслано. Учасник: Марія.'
        : result === 'failure'
          ? 'Не вдалося надіслати скаргу. Учасник: Марія. Скарга вже на розгляді.'
          : 'Не вдалося надіслати скаргу. Спробуйте ще раз. Учасник: Марія.',
    );
    expect(message.closest('.teach-write-outcomes')).toBeTruthy();
    expect(document.activeElement).toBe(tab);
  },
);

test.each(['success', 'failure'])(
  'T1 announces a detached Unblock %s above the panels and keeps focus on the tab',
  async (result) => {
    const unblock = deferred<Awaited<ReturnType<EnrollmentRepository['unblock']>>>();
    const router = createWorkspaceRouter(
      '?tab=participants',
      {},
      { unblock: () => unblock.promise },
    );
    await router.load();
    renderRouter(router, undefined, createRoutePortalHost());
    await userEvent.click(await screen.findByRole('button', { name: /^Розблокувати · Марія/ }));
    await userEvent.click(workspaceTab('Коментарі'));
    await act(async () =>
      unblock.resolve(
        result === 'success'
          ? { ok: true, value: undefined }
          : { ok: false, error: { code: 'grant_transition_invalid' } },
      ),
    );
    const message =
      result === 'success'
        ? await screen.findByText('Учасника розблоковано. Учасник: Марія.')
        : await screen.findByRole('alert');
    if (result === 'failure') {
      expect(message.textContent).toBe(
        'Не вдалося розблокувати учасника «Марія». Стан участі вже змінився. Оновіть і спробуйте ще раз.',
      );
    }
    expect(message.closest('.teach-write-outcomes')).toBeTruthy();
    expect(document.activeElement).toBe(workspaceTab('Коментарі'));
  },
);

test('T1 focuses the queue heading when Dismiss removes its own row', async () => {
  const dismiss = deferred<Awaited<ReturnType<TeachRepository['dismissReport']>>>();
  let dismissed = false;
  const router = createWorkspaceRouter('?tab=reports', {
    listModerationQueue: async () => (dismissed ? emptyWorkspaceQueue : reportedWorkspaceQueue),
    dismissReport: async () => {
      const result = await dismiss.promise;
      dismissed = result.ok;
      return result;
    },
  });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  await userEvent.click(await screen.findByRole('button', { name: /^Відхилити скарги · Марія/ }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Відхилити скарги' }),
  );
  await act(async () => dismiss.resolve({ ok: true, value: undefined }));
  expect(await screen.findByText('Відкритих скарг немає.')).toBeTruthy();
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Черга модерації' })),
  );
  expect(screen.queryByText(/^Скарги відхилено\./)).toBeNull();
});

test('T1 announces Remove after an unrelated refresh unmounts its origin', async () => {
  const remove = deferred<Awaited<ReturnType<TeachRepository['removeComment']>>>();
  const router = createWorkspaceRouter(
    '?tab=reports',
    {
      listModerationQueue: rs
        .fn()
        .mockResolvedValueOnce(reportedWorkspaceQueue)
        .mockResolvedValue(emptyWorkspaceQueue),
      removeComment: () => remove.promise,
    },
    {},
    'admin',
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  await userEvent.click(await screen.findByRole('button', { name: /^Прибрати коментар · Марія/ }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Прибрати коментар' }),
  );
  await act(async () => {
    await router.options.context.queryClient.invalidateQueries({
      queryKey: teachModerationQueueQueryKey(workspaceCourse),
    });
  });
  expect(await screen.findByText('Відкритих скарг немає.')).toBeTruthy();
  workspaceTab('Скарги').focus();
  await act(async () => remove.resolve({ ok: true, value: undefined }));
  expect(
    (await screen.findByText('Матеріал прибрано. Автор: Марія.')).closest('.teach-write-outcomes'),
  ).toBeTruthy();
  expect(document.activeElement).toBe(workspaceTab('Скарги'));
});

test('T1 waits for an in-flight retry when there is an error and no cached page', async () => {
  const retry = deferred<typeof emptyWorkspaceQueue>();
  const router = createWorkspaceRouter('', {
    listModerationQueue: rs
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { code: 'dependency_unavailable' } })
      .mockImplementation(() => retry.promise),
  });
  const { queryClient, teach } = router.options.context;
  const options = teach.moderationQueue(workspaceCourse);
  await expect(queryClient.fetchInfiniteQuery(options)).rejects.toThrow('dependency_unavailable');
  const retrying = queryClient.fetchInfiniteQuery(options);
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  expect(screen.getByRole('tabpanel').textContent).toContain('Завантажуємо чергу…');
  expect(router.history.location.search).toBe('');
  await act(async () => {
    retry.resolve(emptyWorkspaceQueue);
    await retrying;
  });
  expect(await screen.findByRole('heading', { name: 'Учасники' })).toBeTruthy();
  expect(router.history.location.search).toBe('?tab=participants');
});

test('T1 leaves the destination focus and messages alone when a pending report settles after departure', async () => {
  const report = deferred<Awaited<ReturnType<EnrollmentRepository['reportStudent']>>>();
  const router = createWorkspaceRouter(
    '?tab=participants',
    {},
    {
      reportStudent: () => report.promise,
    },
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  const dialog = await openParticipantReport();
  await userEvent.type(within(dialog).getByRole('textbox'), 'Причина');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
  await act(async () => {
    await router.navigate({
      to: '/teach/courses/$courseId',
      params: { courseId: secondWorkspaceCourse },
      search: { tab: 'comments' },
    });
  });
  expect(screen.queryByRole('dialog')).toBeNull();
  const destination = await screen.findByRole('heading', { name: 'Коментарі курсу' });
  destination.focus();
  await act(async () => report.resolve({ ok: true, value: undefined }));
  expect(screen.queryByText(/^Скаргу надіслано/)).toBeNull();
  expect(document.activeElement).toBe(destination);
});

test('T1 reports success once above the roster when a refresh removes the originating dialog', async () => {
  const report = deferred<Awaited<ReturnType<EnrollmentRepository['reportStudent']>>>();
  let rowPresent = true;
  const router = createWorkspaceRouter(
    '?tab=participants',
    {},
    {
      roster: async () => ({
        ok: true,
        value: { entries: rowPresent ? [workspaceParticipant] : [], nextCursor: null },
      }),
      reportStudent: () => report.promise,
    },
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  const dialog = await openParticipantReport();
  await userEvent.type(within(dialog).getByRole('textbox'), 'Причина');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
  rowPresent = false;
  await act(async () => {
    await router.options.context.queryClient.invalidateQueries({
      queryKey: enrollmentRosterQueryKey(workspaceCourse),
    });
  });
  expect(await screen.findByText('Поки немає учасників')).toBeTruthy();
  const heading = screen.getByRole('heading', { name: 'Учасники', level: 2 });
  heading.focus();
  await act(async () => report.resolve({ ok: true, value: undefined }));
  const status = await screen.findByText('Скаргу надіслано. Учасник: Марія.');
  expect(status.closest('.teach-write-outcomes')).toBeTruthy();
  expect(screen.getAllByText(/^Скаргу надіслано/)).toHaveLength(1);
  expect(document.activeElement).toBe(heading);
});

test.each([
  { role: 'instructor', status: 'published', back: '/teach', backLabel: 'Мої курси' },
  { role: 'admin', status: 'draft', back: '/admin', backLabel: 'Курси' },
  { role: 'instructor', status: 'archived', back: '/teach', backLabel: 'Мої курси' },
] as const)(
  'T1 names the $status course and provides the $role return link',
  async ({ role, status, back, backLabel }) => {
    const detail = { ...adminTree(user('instructor')), status };
    const router = createWorkspaceRouter('?tab=program', {}, {}, role, detail);
    await router.load();
    renderRouter(router);
    const heading = await screen.findByRole('heading', { name: detail.title, level: 1 });
    expect(heading.parentElement?.textContent).toContain('Робоче місце викладача');
    expect(document.title).toBe(`${detail.title} — Робоче місце викладача — CourseForge`);
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: backLabel }).getAttribute('href')).toBe(back);
    const nav = screen.getByRole('navigation', { name: 'Кабінет викладача' });
    expect(within(nav).getByRole('link', { name: 'Мої курси' }).getAttribute('aria-current')).toBe(
      'page',
    );
    const publicLink = within(main).queryByRole('link', { name: 'Відкрити сторінку курсу' });
    if (status === 'published') {
      expect(publicLink?.getAttribute('href')).toBe(`/courses/${detail.slug}`);
    } else {
      expect(publicLink).toBeNull();
    }
  },
);

test('T1 reports loaded row counts and exact lesson and fully loaded blocked counts', async () => {
  const rosterNext = deferred<Awaited<ReturnType<EnrollmentRepository['roster']>>>();
  const detail = {
    ...adminTree(user('instructor')),
    studentCount: 99,
    modules: [
      {
        id: asBrandedId('20000000-0000-4000-8000-000000000001', 'module'),
        title: 'Модуль',
        lessons: [
          {
            id: asBrandedId('30000000-0000-4000-8000-000000000001', 'lesson'),
            title: 'Основи',
            isPreview: false,
          },
          {
            id: asBrandedId('30000000-0000-4000-8000-000000000002', 'lesson'),
            title: 'Далі',
            isPreview: false,
          },
        ],
      },
    ],
  };
  const removed = { ...reportedComment.comment, id: 'c2', removed: true, body: null };
  const router = createWorkspaceRouter(
    '?tab=participants',
    {
      listModerationQueue: async () => ({
        ok: true,
        value: { items: [{ ...reportedComment, openReports: 9 }], nextCursor: 'reports-next' },
      }),
      listCourseComments: async () => ({
        ok: true,
        value: { comments: [removed], nextCursor: 'comments-next' },
      }),
    },
    {
      roster: async (_id, cursor) =>
        cursor
          ? rosterNext.promise
          : { ok: true, value: { entries: [workspaceParticipant], nextCursor: 'roster-next' } },
    },
    'instructor',
    detail,
  );
  await router.load();
  renderRouter(router);
  const strip = await screen.findByRole('group', { name: 'Стан курсу' });
  const value = (label: string) =>
    within(strip).getByText(label).querySelector('strong')?.textContent;
  await waitFor(() => expect(value('матеріал зі скаргами')).toBe('1+'));
  expect(value('учасник')).toBe('1+');
  expect(within(strip).queryByText(/^заблокован/)).toBeNull();
  expect(value('уроки')).toBe('2');
  expect(value('коментар')).toBe('1+');
  expect(workspaceTab('Скарги').textContent).toMatch(/1\+$/);
  expect(workspaceTab('Учасники').textContent).toMatch(/1\+$/);
  expect(workspaceTab('Коментарі').textContent).toMatch(/1\+$/);
  expect(workspaceTab('Програма').textContent).toMatch(/2$/);

  const participants = within(screen.getByRole('region', { name: 'Учасники' }));
  expect(participants.getByText(/Дата запису:/)).toBeTruthy();
  await userEvent.click(participants.getByRole('button', { name: 'Показати ще' }));
  await act(async () =>
    rosterNext.resolve({
      ok: true,
      value: {
        entries: [{ ...workspaceParticipant, userId: 'another', state: 'active' }],
        nextCursor: null,
      },
    }),
  );
  await waitFor(() => expect(value('учасники')).toBe('2'));
  expect(value('заблокований')).toBe('1');
  expect(workspaceTab('Учасники').textContent).toMatch(/2$/);
});

test.each([
  {
    language: 'uk',
    count: 1,
    group: 'Стан курсу',
    labels: ['матеріал зі скаргами', 'учасник', 'заблокований', 'урок', 'коментар'],
  },
  {
    language: 'uk',
    count: 5,
    group: 'Стан курсу',
    labels: ['матеріалів зі скаргами', 'учасників', 'заблокованих', 'уроків', 'коментарів'],
  },
  {
    language: 'en',
    count: 1,
    group: 'Course overview',
    labels: ['reported item', 'participant', 'blocked participant', 'lesson', 'comment'],
  },
  {
    language: 'en',
    count: 5,
    group: 'Course overview',
    labels: ['reported items', 'participants', 'blocked participants', 'lessons', 'comments'],
  },
] as const)(
  'T1 inflects $language summary labels for $count loaded rows',
  async ({ language, count, group, labels }) => {
    const router = createWorkspaceRouter(
      '?tab=participants',
      {
        listModerationQueue: async () => ({
          ok: true,
          value: {
            items: Array.from({ length: count }, (_, index) => ({
              ...reportedComment,
              comment: { ...reportedComment.comment, id: `report-${index}` },
            })),
            nextCursor: 'reports-next',
          },
        }),
        listCourseComments: async () => ({
          ok: true,
          value: {
            comments: Array.from({ length: count }, (_, index) => ({
              ...reportedComment.comment,
              id: `comment-${index}`,
            })),
            nextCursor: 'comments-next',
          },
        }),
      },
      {
        roster: async () => ({
          ok: true,
          value: {
            entries: Array.from({ length: count }, (_, index) => ({
              ...workspaceParticipant,
              userId: `participant-${index}`,
              state: 'blocked',
            })),
            nextCursor: null,
          },
        }),
      },
      'instructor',
      {
        ...adminTree(user('instructor')),
        modules: [
          {
            id: asBrandedId('20000000-0000-4000-8000-000000000001', 'module'),
            title: 'Module',
            lessons: Array.from({ length: count }, (_, index) => ({
              id: asBrandedId(`30000000-0000-4000-8000-00000000000${index + 1}`, 'lesson'),
              title: `Lesson ${index + 1}`,
              isPreview: false,
            })),
          },
        ],
      },
      language,
    );
    await router.load();
    renderRouter(router);
    const strip = within(await screen.findByRole('group', { name: group }));
    await waitFor(() =>
      expect(
        labels.map((label) => strip.getByText(label).querySelector('strong')?.textContent),
      ).toEqual([`${count}+`, String(count), String(count), String(count), `${count}+`]),
    );
  },
);

test('T1 comments keep full content, removed placeholders and focus across a failed next page', async () => {
  const first = deferred<Awaited<ReturnType<TeachRepository['listCourseComments']>>>();
  const next = deferred<Awaited<ReturnType<TeachRepository['listCourseComments']>>>();
  const detail = adminTree(user('instructor'));
  const body = 'Повний текст коментаря. '.repeat(12).trim();
  const comment = { ...reportedComment.comment, body, positionMs: 65000 };
  const removed = { ...comment, id: 'removed', body: null, positionMs: null, removed: true };
  const initialPage = {
    comments: Array.from({ length: 4 }, (_, index) => ({
      ...comment,
      id: `initial-${index}`,
      body: index === 0 ? body : `Коментар ${index}`,
    })),
    nextCursor: 'more',
  };
  const listCourseComments = rs
    .fn<TeachRepository['listCourseComments']>()
    .mockImplementationOnce(() => first.promise)
    .mockImplementationOnce(() => next.promise)
    .mockResolvedValueOnce({ ok: true, value: { comments: [removed], nextCursor: null } });
  const router = createWorkspaceRouter(
    '?tab=comments',
    { listCourseComments },
    {},
    'instructor',
    detail,
  );
  await router.load();
  renderRouter(router);
  const comments = within(await screen.findByRole('region', { name: 'Коментарі курсу' }));
  expect(comments.getByText('Завантажуємо коментарі…')).toBeTruthy();
  expect(workspaceTab('Коментарі').textContent).toBe('Коментарі');

  await act(async () => first.resolve({ ok: true, value: initialPage }));
  const [firstComment] = await comments.findAllByRole('listitem');
  if (!firstComment) throw new Error('Missing first comment row');
  const firstRow = within(firstComment);
  expect(firstRow.getByText('Марія')).toBeTruthy();
  expect(firstRow.getByText(body)).toBeTruthy();
  expect(firstRow.getByRole('link', { name: 'Основи · Відкрити урок' }).getAttribute('href')).toBe(
    `/learn/${detail.slug}/${comment.lessonId}`,
  );
  expect(firstRow.getByText('01:05 у відео').getAttribute('datetime')).toBe('PT65S');
  expect(firstRow.getByText(/01\.12\.2026/).getAttribute('datetime')).toBe(comment.createdAt);
  const more = comments.getByRole('button', { name: 'Показати ще' });
  await userEvent.click(more);
  expect(document.activeElement).toBe(more);
  await act(async () => next.resolve({ ok: false, error: { code: 'dependency_unavailable' } }));
  expect(await comments.findByRole('alert')).toBeTruthy();
  expect(comments.getAllByRole('listitem')).toHaveLength(4);
  expect(comments.queryByRole('button', { name: 'Спробувати ще раз' })).toBeNull();
  expect(workspaceTab('Коментарі').textContent).toBe('Коментарі');
  expect(document.activeElement).toBe(more);

  await userEvent.click(more);
  await waitFor(() => expect(comments.getAllByRole('listitem')).toHaveLength(5));
  const lastRow = comments.getAllByRole('listitem')[4];
  expect(lastRow?.textContent).toMatch(/Коментар видалено/);
  expect(document.activeElement).toBe(lastRow);
  expect(workspaceTab('Коментарі').textContent).toMatch(/5$/);
  expect(listCourseComments.mock.calls.map(([, cursor]) => cursor)).toEqual([
    undefined,
    'more',
    'more',
  ]);
});

test('T1 offers a first-page comment retry and uses one empty treatment in every panel', async () => {
  let available = false;
  const listCourseComments: TeachRepository['listCourseComments'] = async () =>
    available
      ? { ok: true, value: { comments: [], nextCursor: null } }
      : { ok: false, error: { code: 'dependency_unavailable' } };
  const router = createWorkspaceRouter(
    '?tab=comments',
    { listCourseComments },
    {
      roster: async () => ({ ok: true, value: { entries: [], nextCursor: null } }),
    },
    'instructor',
    adminTree(user('instructor')),
  );
  await router.load();
  renderRouter(router);
  const comments = within(await screen.findByRole('region', { name: 'Коментарі курсу' }));
  const retry = await comments.findByRole('button', { name: 'Спробувати ще раз' });
  expect(comments.getByRole('alert')).toBeTruthy();
  available = true;
  await userEvent.click(retry);
  for (const [tab, message] of [
    ['comments', 'Коментарів у курсі ще немає.'],
    ['reports', 'Відкритих скарг немає.'],
    ['participants', 'Поки немає учасників'],
    ['program', 'Уроків ще немає.'],
  ] as const) {
    await setWorkspaceTab(router, tab);
    expect(await screen.findByText(message, { selector: '.teach-panel-empty' })).toBeTruthy();
  }
});

test('T1 moves focus from a tab on history changes and leaves a mounted link focused', async () => {
  const router = createWorkspaceRouter('?tab=reports');
  await router.load();
  renderRouter(router);
  await act(async () => router.history.push(`${workspacePath}?tab=comments`));
  workspaceTab('Коментарі').focus();
  await act(async () => router.history.back());
  await waitFor(() => expect(document.activeElement).toBe(workspaceTab('Скарги')));
  await act(async () => router.history.forward());
  await waitFor(() => expect(document.activeElement).toBe(workspaceTab('Коментарі')));
  const back = within(screen.getByRole('main')).getByRole('link', { name: 'Мої курси' });
  back.focus();
  await setWorkspaceTab(router, 'program');
  expect(document.activeElement).toBe(back);
});

test('T1 keeps each pending write result, closes a notice with focus, and clears old notices at the next write', async () => {
  type Result = Awaited<ReturnType<EnrollmentRepository['unblock']>>;
  const first = deferred<Result>();
  const second = deferred<Result>();
  const third = deferred<Result>();
  const unblock = rs
    .fn<EnrollmentRepository['unblock']>()
    .mockImplementationOnce(() => first.promise)
    .mockImplementationOnce(() => second.promise)
    .mockImplementationOnce(() => third.promise);
  const router = createWorkspaceRouter(
    '?tab=participants',
    {},
    {
      roster: async () => ({
        ok: true,
        value: {
          entries: [
            workspaceParticipant,
            { ...workspaceParticipant, userId: 'second', displayName: 'Ivan Koval' },
          ],
          nextCursor: null,
        },
      }),
      unblock,
    },
    'instructor',
    undefined,
    'en',
  );
  await router.load();
  renderRouter(router);
  const press = async (name: string) =>
    userEvent.click(await screen.findByRole('button', { name: new RegExp(`^Unblock · ${name}`) }));
  await press('Марія');
  await press('Ivan Koval');
  await setWorkspaceTab(router, 'program');
  await act(async () => first.resolve({ ok: true, value: undefined }));
  await act(async () => second.resolve({ ok: false, error: { code: 'dependency_unavailable' } }));
  const success = await screen.findByText('Марія was unblocked.');
  const failure = await screen.findByText(/^Could not unblock participant Ivan Koval\. /);
  const close = screen.getByRole('button', { name: 'Close message: Марія was unblocked.' });
  close.focus();
  await userEvent.keyboard('{Enter}');
  expect(success.isConnected).toBe(false);
  expect(document.activeElement).toBe(workspaceTab('Program'));
  expect(failure.isConnected).toBe(true);

  await setWorkspaceTab(router, 'participants');
  await press('Марія');
  expect(failure.isConnected).toBe(false);
  await setWorkspaceTab(router, 'program');
  await act(async () => third.resolve({ ok: true, value: undefined }));
  expect(await screen.findByText('Марія was unblocked.')).toBeTruthy();
  expect(unblock).toHaveBeenCalledTimes(3);
});

test.each(['success', 'failure'] as const)(
  'T1 keeps a report %s when a held departure is superseded',
  async (outcome) => {
    type Result = Awaited<ReturnType<EnrollmentRepository['reportStudent']>>;
    const first = deferred<Result>();
    const destination = deferred<Awaited<ReturnType<TeachRepository['listLearners']>>>();
    const listLearners = rs.fn(() => destination.promise);
    const reportStudent = rs
      .fn<EnrollmentRepository['reportStudent']>()
      .mockImplementationOnce(() => first.promise)
      .mockResolvedValue({ ok: true, value: undefined });
    const router = createWorkspaceRouter('?tab=participants', { listLearners }, { reportStudent });
    router.update({ ...router.options, defaultPendingMs: Infinity });
    await router.load();
    renderRouter(router, undefined, createRoutePortalHost());
    const dialog = await openParticipantReport();
    const reason = within(dialog).getByRole('textbox');
    const submit = (current: HTMLElement) =>
      userEvent.click(within(current).getByRole('button', { name: 'Надіслати скаргу' }));
    await userEvent.type(reason, 'Перша причина');
    await submit(dialog);
    expect(reportStudent).toHaveBeenCalledTimes(1);

    try {
      await act(async () => router.history.push('/teach/learners'));
      await waitFor(() => expect(listLearners).toHaveBeenCalledTimes(1));
      expect(router.history.location.pathname).toBe('/teach/learners');
      expect(dialog.isConnected).toBe(true);
      await act(async () =>
        first.resolve(
          outcome === 'success'
            ? { ok: true, value: undefined }
            : { ok: false, error: { code: 'report_already_open' } },
        ),
      );
      await act(async () => router.history.back());
      await waitFor(() =>
        expect(router.state.resolvedLocation?.href).toBe(`${workspacePath}?tab=participants`),
      );

      if (outcome === 'success') {
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(await screen.findByText('Скаргу надіслано')).toBeTruthy();
        const next = await openParticipantReport();
        await userEvent.type(within(next).getByRole('textbox'), 'Друга причина');
        await submit(next);
      } else {
        expect(screen.getByRole('dialog')).toBe(dialog);
        expect((await within(dialog).findByRole('alert')).textContent).toBe(
          'Скарга вже на розгляді.',
        );
        expect(reason).toHaveProperty('value', 'Перша причина');
        await submit(dialog);
      }
      expect(reportStudent).toHaveBeenCalledTimes(2);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    } finally {
      await act(async () =>
        destination.resolve({ ok: true, value: { entries: [], nextCursor: null } }),
      );
    }
  },
);

test('T1 can write from a trailing-slash client history entry', async () => {
  const unblock = rs
    .fn<EnrollmentRepository['unblock']>()
    .mockResolvedValue({ ok: true, value: undefined });
  const router = createWorkspaceRouter('?tab=participants', {}, { unblock });
  await router.load();
  renderRouter(router);
  await act(async () => router.history.push(`${workspacePath}/?tab=participants`));
  expect(router.history.location.pathname).toBe(`${workspacePath}/`);
  await userEvent.click(await screen.findByRole('button', { name: /^Розблокувати · Марія/ }));
  const sends = unblock.mock.calls.length;
  await userEvent.click(workspaceTab('Коментарі'));
  expect({
    sends,
    selection: workspaceTab('Коментарі').getAttribute('aria-selected'),
  }).toEqual({ sends: 1, selection: 'true' });
});

test('T1 resumes the default tab when Back supersedes a held Teach departure', async () => {
  const queue = deferred<typeof emptyWorkspaceQueue>();
  const destination = deferred<Awaited<ReturnType<TeachRepository['listLearners']>>>();
  const listLearners = rs.fn(() => destination.promise);
  const router = createWorkspaceRouter('/', {
    listLearners,
    listModerationQueue: () => queue.promise,
  });
  router.update({ ...router.options, defaultPendingMs: Infinity });
  await router.load();
  renderRouter(router);
  const tab = workspaceTab('Учасники');
  try {
    await act(async () => router.history.push('/teach/learners'));
    await waitFor(() => expect(listLearners).toHaveBeenCalledTimes(1));
    await act(async () => queue.resolve(emptyWorkspaceQueue));
    expect(router.history.location.pathname).toBe('/teach/learners');
    expect(tab.isConnected).toBe(true);

    await act(async () => router.history.back());
    expect(await screen.findByRole('region', { name: 'Учасники' })).toBeTruthy();
    expect(router.history.location.search).toBe('?tab=participants');
    expect(workspaceTab('Учасники')).toBe(tab);
  } finally {
    await act(async () =>
      destination.resolve({ ok: true, value: { entries: [], nextCursor: null } }),
    );
  }
});

test('T1 keeps the same participant Unblock pending across a tab remount', async () => {
  const held = deferred<Awaited<ReturnType<EnrollmentRepository['unblock']>>>();
  const unblock = rs.fn(() => held.promise);
  const router = createWorkspaceRouter('?tab=participants', {}, { unblock });
  await router.load();
  renderRouter(router);
  const button = () => screen.getByRole('button', { name: /^Розблокувати · Марія/ });
  await userEvent.click(await screen.findByRole('button', { name: /^Розблокувати · Марія/ }));
  await setWorkspaceTab(router, 'comments');
  await setWorkspaceTab(router, 'participants');
  await userEvent.click(button());
  expect(unblock).toHaveBeenCalledTimes(1);
  button().focus();
  expect(document.activeElement).toBe(button());
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test('T1 keeps concurrent Unblocks pending independently in the visible roster', async () => {
  const held = deferred<Awaited<ReturnType<EnrollmentRepository['unblock']>>>();
  const unblock = rs.fn(() => held.promise);
  const router = createWorkspaceRouter(
    '?tab=participants',
    {},
    {
      unblock,
      roster: async () => ({
        ok: true,
        value: {
          entries: [
            workspaceParticipant,
            { ...workspaceParticipant, userId: 'another', displayName: 'Іван' },
          ],
          nextCursor: null,
        },
      }),
    },
  );
  await router.load();
  renderRouter(router);
  const first = await screen.findByRole('button', { name: /^Розблокувати · Марія/ });
  await userEvent.click(first);
  await userEvent.click(screen.getByRole('button', { name: /^Розблокувати · Іван/ }));
  await userEvent.click(first);
  expect(unblock).toHaveBeenCalledTimes(2);
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test('T1 keeps a participant Report pending when its dialog and tab remount', async () => {
  const held = deferred<Awaited<ReturnType<EnrollmentRepository['reportStudent']>>>();
  const reportStudent = rs.fn(() => held.promise);
  const router = createWorkspaceRouter('?tab=participants', {}, { reportStudent });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  const submit = async (dialog: HTMLElement) => {
    await userEvent.type(within(dialog).getByRole('textbox'), 'Спам');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Надіслати скаргу' }));
  };
  await submit(await openParticipantReport());
  await setWorkspaceTab(router, 'comments');
  await setWorkspaceTab(router, 'participants');
  const trigger = screen.getByRole('button', { name: /^Поскаржитися · Марія/ });
  await userEvent.click(trigger);
  const reopened = screen.queryByRole('dialog');
  if (reopened) await submit(reopened);
  expect(reportStudent).toHaveBeenCalledTimes(1);
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test('T1 announces a Block conflict after a refresh replaces its dialog but keeps the row', async () => {
  const held = deferred<Awaited<ReturnType<EnrollmentRepository['block']>>>();
  let blocked = false;
  const router = createWorkspaceRouter(
    '?tab=participants',
    {},
    {
      block: () => held.promise,
      roster: async () => ({
        ok: true,
        value: {
          entries: [{ ...workspaceParticipant, state: blocked ? 'blocked' : 'active' }],
          nextCursor: null,
        },
      }),
    },
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  const trigger = await screen.findByRole('button', { name: /^Заблокувати · Марія/ });
  const row = trigger.closest('li');
  await userEvent.click(trigger);
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Заблокувати' }),
  );
  blocked = true;
  await act(async () =>
    router.options.context.queryClient.invalidateQueries({
      queryKey: enrollmentRosterQueryKey(workspaceCourse),
    }),
  );
  expect(await screen.findByRole('button', { name: /^Розблокувати · Марія/ })).toBeTruthy();
  expect(row?.isConnected).toBe(true);
  workspaceTab('Учасники').focus();
  await act(async () => held.resolve({ ok: false, error: { code: 'membership_conflict' } }));
  expect((await screen.findByRole('alert')).closest('.teach-write-outcomes')).toBeTruthy();
  expect(document.activeElement).toBe(workspaceTab('Учасники'));
});

test.each(['another actor', 'another role'])(
  'T1 drops the previous result on the same course for %s',
  async (change) => {
    const held = deferred<Awaited<ReturnType<EnrollmentRepository['unblock']>>>();
    const router = createWorkspaceRouter(
      '?tab=participants',
      {},
      { unblock: () => held.promise },
      'admin',
    );
    await router.load();
    renderRouter(router);
    await userEvent.click(await screen.findByRole('button', { name: /^Розблокувати · Марія/ }));
    await setWorkspaceTab(router, 'comments');
    const next =
      change === 'another role'
        ? { ...user('admin'), role: 'instructor' as const }
        : { ...user('admin'), id: '40000000-0000-4000-8000-000000000009' };
    answerWith(next);
    await act(async () => {
      router.options.context.queryClient.setQueryData(sessionQueryKey, next);
      await router.invalidate({ sync: true });
    });
    await act(async () => held.resolve({ ok: true, value: undefined }));
    await waitFor(() => expect(router.options.context.queryClient.isMutating()).toBe(0));
    expect(screen.queryByText('Учасника розблоковано. Учасник: Марія.')).toBeNull();
  },
);

test('T1 announces Dismiss when another refresh removes its origin after the API succeeds', async () => {
  const heldRefresh = deferred<typeof emptyWorkspaceQueue>();
  const listModerationQueue = rs
    .fn<TeachRepository['listModerationQueue']>()
    .mockResolvedValueOnce(reportedWorkspaceQueue)
    .mockImplementationOnce(() => heldRefresh.promise)
    .mockResolvedValue(emptyWorkspaceQueue);
  const router = createWorkspaceRouter('?tab=reports', {
    listModerationQueue,
    dismissReport: async () => ({ ok: true, value: undefined }),
  });
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  await userEvent.click(await screen.findByRole('button', { name: /^Відхилити скарги · Марія/ }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Відхилити скарги' }),
  );
  await waitFor(() => expect(listModerationQueue).toHaveBeenCalledTimes(2));
  await act(async () =>
    router.options.context.queryClient.invalidateQueries({
      queryKey: teachModerationQueueQueryKey(workspaceCourse),
    }),
  );
  expect(await screen.findByText('Відкритих скарг немає.')).toBeTruthy();
  await act(async () => heldRefresh.resolve(emptyWorkspaceQueue));
  expect(
    (await screen.findByText('Скарги відхилено. Автор матеріалу: Марія.')).closest(
      '.teach-write-outcomes',
    ),
  ).toBeTruthy();
});

const reportedReview = {
  kind: 'review',
  openReports: 1,
  authorBlocked: false,
  comment: null,
  review: {
    id: 'r1',
    authorDisplayName: 'Олена',
    stars: 2,
    body: 'Відгук на уроки',
    completedLessons: 1,
    totalLessons: 4,
    createdAt: '2026-12-01T00:00:00Z',
    editedAt: null,
  },
} satisfies ModerationQueueItem;

test.each([
  { item: reportedComment, label: 'Відхилити скарги', action: 'dismissReport' },
  { item: reportedComment, label: 'Прибрати коментар', action: 'removeComment' },
  { item: reportedReview, label: 'Відхилити скаргу', action: 'dismissReviewReport' },
  { item: reportedReview, label: 'Прибрати відгук', action: 'removeReview' },
  { item: reportedComment, label: 'Заблокувати автора', action: 'blockAuthor' },
  { item: reportedReview, label: 'Заблокувати автора', action: 'blockAuthor' },
  {
    item: { ...reportedComment, authorBlocked: true },
    label: 'Розблокувати автора',
    action: 'unblockAuthor',
  },
  {
    item: { ...reportedReview, authorBlocked: true },
    label: 'Розблокувати автора',
    action: 'unblockAuthor',
  },
])('T1 keeps $item.kind $action pending on return to Reports', async ({ item, label, action }) => {
  const held = deferred<{ ok: true; value: undefined }>();
  const write = rs.fn(() => held.promise);
  const router = createWorkspaceRouter(
    '?tab=reports',
    {
      listModerationQueue: async () => ({ ok: true, value: { items: [item], nextCursor: null } }),
      [action]: write,
    },
    {},
    'admin',
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  async function tryWrite() {
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${label} · `) }));
    const dialog = screen.queryByRole('dialog');
    if (dialog) await userEvent.click(within(dialog).getByRole('button', { name: label }));
  }
  await tryWrite();
  expect(write).toHaveBeenCalledTimes(1);
  await setWorkspaceTab(router, 'comments');
  await setWorkspaceTab(router, 'reports');
  await tryWrite();
  expect(write).toHaveBeenCalledTimes(1);
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test('T1 drops a pending review removal when the admin becomes an instructor', async () => {
  const held = deferred<Awaited<ReturnType<TeachRepository['removeReview']>>>();
  const router = createWorkspaceRouter(
    '?tab=reports',
    {
      listModerationQueue: async () => ({
        ok: true,
        value: { items: [reportedReview], nextCursor: null },
      }),
      removeReview: () => held.promise,
    },
    {},
    'admin',
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  await userEvent.click(await screen.findByRole('button', { name: /^Прибрати відгук · / }));
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Прибрати відгук' }),
  );
  const next = { ...user('admin'), role: 'instructor' as const };
  answerWith(next);
  await act(async () => {
    router.options.context.queryClient.setQueryData(sessionQueryKey, next);
    await router.invalidate({ sync: true });
  });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('Відгук на уроки')).toBeTruthy();
  await act(async () => held.resolve({ ok: false, error: { code: 'review_not_found' } }));
  await waitFor(() => expect(router.options.context.queryClient.isMutating()).toBe(0));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('T1 keeps a participant Block pending when its confirmation remounts', async () => {
  const held = deferred<Awaited<ReturnType<EnrollmentRepository['block']>>>();
  const block = rs.fn(() => held.promise);
  const router = createWorkspaceRouter(
    '?tab=participants',
    {},
    {
      roster: async () => ({
        ok: true,
        value: { entries: [{ ...workspaceParticipant, state: 'active' }], nextCursor: null },
      }),
      block,
    },
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  async function tryBlock() {
    await userEvent.click(await screen.findByRole('button', { name: /^Заблокувати · Марія/ }));
    const dialog = screen.queryByRole('dialog');
    if (dialog) await userEvent.click(within(dialog).getByRole('button', { name: 'Заблокувати' }));
  }
  await tryBlock();
  expect(block).toHaveBeenCalledTimes(1);
  await setWorkspaceTab(router, 'comments');
  await setWorkspaceTab(router, 'participants');
  await tryBlock();
  expect(block).toHaveBeenCalledTimes(1);
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test('T1 keeps concurrent author Unblocks pending on both queue rows', async () => {
  const held = deferred<{ ok: true; value: undefined }>();
  const unblockAuthor = rs.fn(() => held.promise);
  const router = createWorkspaceRouter('?tab=reports', {
    listModerationQueue: async () => ({
      ok: true,
      value: {
        items: [
          { ...reportedComment, authorBlocked: true },
          { ...reportedReview, authorBlocked: true },
        ],
        nextCursor: null,
      },
    }),
    unblockAuthor,
  });
  await router.load();
  renderRouter(router);
  const comment = await screen.findByRole('button', { name: /^Розблокувати автора · Марія/ });
  const review = screen.getByRole('button', { name: /^Розблокувати автора · Олена/ });
  await userEvent.click(comment);
  await userEvent.click(review);
  await userEvent.click(comment);
  expect(unblockAuthor).toHaveBeenCalledTimes(2);
  expect(comment.hasAttribute('disabled')).toBe(false);
  expect(review.hasAttribute('disabled')).toBe(false);
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test.each([
  { action: 'dismissReport', label: 'Відхилити скарги' },
  { action: 'removeComment', label: 'Прибрати коментар' },
])('T1 allows $action on a second target while the first is pending', async ({ action, label }) => {
  const held = deferred<{ ok: true; value: undefined }>();
  const write = rs.fn(() => held.promise);
  const router = createWorkspaceRouter(
    '?tab=reports',
    {
      listModerationQueue: async () => ({
        ok: true,
        value: {
          items: [
            reportedComment,
            {
              ...reportedComment,
              comment: { ...reportedComment.comment, id: 'c2', author: { displayName: 'Іван' } },
            },
          ],
          nextCursor: null,
        },
      }),
      [action]: write,
    },
    {},
    'admin',
  );
  await router.load();
  renderRouter(router, undefined, createRoutePortalHost());
  async function tryWrite(name: string) {
    await userEvent.click(
      await screen.findByRole('button', { name: new RegExp(`^${label} · ${name}`) }),
    );
    const dialog = screen.queryByRole('dialog');
    if (dialog) await userEvent.click(within(dialog).getByRole('button', { name: label }));
  }
  await tryWrite('Марія');
  expect(write).toHaveBeenCalledTimes(1);
  await setWorkspaceTab(router, 'comments');
  await setWorkspaceTab(router, 'reports');
  await tryWrite('Іван');
  expect(write).toHaveBeenCalledTimes(2);
  await act(async () => held.resolve({ ok: true, value: undefined }));
});

test('T1 ignores a pending Unblock result after signing out of the course workspace', async () => {
  const held = deferred<Awaited<ReturnType<EnrollmentRepository['unblock']>>>();
  const router = createWorkspaceRouter('?tab=participants', {}, { unblock: () => held.promise });
  server.use(
    http.post(logoutUrl, () => {
      answerWith(null);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await router.load();
  renderRouter(router);
  await userEvent.click(await screen.findByRole('button', { name: /^Розблокувати · Марія/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Вийти' }));
  await waitFor(() => expect(router.state.location.href).toBe('/courses'));
  const destination = await screen.findByRole('heading', { level: 1 });
  destination.setAttribute('tabindex', '-1');
  destination.focus();
  await act(async () => held.resolve({ ok: false, error: { code: 'grant_transition_invalid' } }));
  await waitFor(() => expect(router.options.context.queryClient.isMutating()).toBe(0));
  expect(screen.queryByText(/^Не вдалося розблокувати учасника/)).toBeNull();
  expect(document.activeElement).toBe(destination);
});
