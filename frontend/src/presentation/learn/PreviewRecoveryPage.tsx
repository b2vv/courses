import { useLayoutEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { LearningCourse } from '../../modules/playback';

export type PreviewRecovery =
  | { readonly kind: 'changed'; readonly course: LearningCourse }
  | { readonly kind: 'unavailable' };

export function PreviewRecoveryPage({
  recovery,
  slug,
}: {
  readonly recovery: PreviewRecovery;
  readonly slug: string;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  useLayoutEffect(() => {
    // The next navigation must read fresh details. Leave the completed review pages in cache.
    queryClient.removeQueries({ queryKey: ['course', slug], exact: true });
  }, [queryClient, slug]);

  if (recovery.kind === 'unavailable') {
    return (
      <section className="preview-recovery">
        <h1>{t('learn.previewRecovery.unavailable')}</h1>
        <Link className="ui-link" to="/courses">
          {t('catalog.goToCatalog')}
        </Link>
      </section>
    );
  }
  const previews = recovery.course.modules.flatMap((module) =>
    module.lessons
      .filter((lesson) => lesson.isPreview)
      .map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        module: module.title,
      })),
  );
  return (
    <section className="preview-recovery">
      <h1>{t('learn.previewRecovery.changed')}</h1>
      {previews.length === 0 ? (
        <p>{t('learn.previewRecovery.empty')}</p>
      ) : (
        <ul>
          {previews.map((lesson) => (
            <li key={lesson.id}>
              <Link className="ui-link" to="/learn/$" params={{ _splat: `${slug}/${lesson.id}` }}>
                {t('learn.previewRecovery.lesson', { title: lesson.title, module: lesson.module })}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link className="ui-link" to="/courses/$slug" params={{ slug }} preload={false}>
        {t('learn.previewRecovery.back')}
      </Link>
    </section>
  );
}
