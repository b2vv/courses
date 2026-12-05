import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link as RouterLink } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ensureRouteQuery } from '../app/composition/catalog-queries';
import { pageTitleHead } from '../app/composition/page-title';
import { CourseListFailure, CourseListPending } from '../modules/admin';
import { EmptyState, Link } from '../presentation/ui';

export const Route = createFileRoute('/teach/')({
  ssr: false,
  loader: ({ context, abortController }) =>
    context.teachActor.role === 'admin'
      ? undefined
      : ensureRouteQuery(
          context.queryClient,
          context.admin.ownCourses(context.teachActor),
          abortController.signal,
          { fresh: true },
        ),
  head: ({ match }) => pageTitleHead(match.context.i18n, 'teach'),
  component: TeachIndex,
  pendingComponent: CourseListPending,
  errorComponent: CourseListFailure,
});

function TeachIndex() {
  const { teachActor } = Route.useRouteContext();
  return teachActor.role === 'admin' ? <AdminTeachIndex /> : <InstructorTeachIndex />;
}

function AdminTeachIndex() {
  const { t } = useTranslation();
  return (
    <section>
      <h1 className="admin-page-heading">{t('teach.index.adminTitle')}</h1>
      <p>{t('teach.index.adminDescription')}</p>
      <RouterLink to="/admin" className="ui-link">
        {t('teach.index.adminCourses')}
      </RouterLink>
    </section>
  );
}

function InstructorTeachIndex() {
  const { t } = useTranslation();
  const { admin, teachActor } = Route.useRouteContext();
  const {
    data: { courses, truncated },
  } = useSuspenseQuery(admin.ownCourses(teachActor));
  return (
    <section>
      <h1 className="admin-page-heading">{t('teach.index.title')}</h1>
      {truncated && (
        <p>
          {t('teach.index.truncated', { count: courses.length })}{' '}
          <RouterLink to="/admin" className="ui-link">
            {t('teach.index.adminCourses')}
          </RouterLink>
        </p>
      )}
      {courses.length === 0 ? (
        <EmptyState title={t('teach.index.empty')} />
      ) : (
        <ul className="admin-queue-list">
          {courses.map((course) => (
            <li key={course.id}>
              <Link href={`/teach/courses/${course.id}`}>{course.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
