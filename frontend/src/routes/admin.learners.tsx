import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { createFileRoute, notFound } from '@tanstack/react-router';
import type { LearnerFilters } from '../modules/teach';
import { learnerFilters, parseLearnerSearch } from '../app/router/learner-search';
import { LearnerOverview } from '../modules/teach';
import { canAdministerAccounts } from '../modules/identity';
import { pageTitleHead } from '../app/composition/page-title';

function toSearch(filters: LearnerFilters) {
  return {
    ...(filters.courseId === undefined ? {} : { courseId: filters.courseId }),
    ...(filters.state === undefined ? {} : { state: filters.state }),
    ...(filters.q === undefined ? {} : { q: filters.q }),
  };
}

export const Route = createFileRoute('/admin/learners')({
  ssr: false,
  beforeLoad: ({ context }) => {
    if (!canAdministerAccounts(context.adminActor)) throw notFound();
  },
  validateSearch: parseLearnerSearch,
  loaderDeps: ({ search }) => learnerFilters(search),
  loader: ({ context, deps }) =>
    context.queryClient.prefetchInfiniteQuery(context.teach.learners('admin', deps)),
  head: ({ match }) => pageTitleHead(match.context.i18n, 'learners'),
  component: AdminLearnersRoute,
});

function AdminLearnersRoute() {
  const { teach } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const filters = learnerFilters(Route.useSearch());
  const learners = useInfiniteQuery(teach.learners('admin', filters));
  const entries = useMemo(
    () => learners.data?.pages.flatMap((page) => page.entries) ?? [],
    [learners.data],
  );
  return (
    <LearnerOverview
      entries={entries}
      isLoading={learners.isLoading}
      error={learners.error}
      hasNextPage={learners.hasNextPage}
      isFetchingNextPage={learners.isFetchingNextPage}
      filters={filters}
      onRetry={() => void learners.refetch()}
      onLoadMore={() => void learners.fetchNextPage()}
      onFiltersChange={(next) => void navigate({ search: toSearch(next) })}
    />
  );
}
