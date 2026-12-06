import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { CourseTree } from '../../../contracts/course';
import { ListView } from '../../../presentation/ui';

type TeachLessonListProps = {
  readonly courseId: string;
  readonly modules: CourseTree['modules'];
};

export function TeachLessonList({ courseId, modules }: TeachLessonListProps) {
  const { t } = useTranslation();
  const populatedModules = modules.filter((module) => module.lessons.length > 0);
  if (populatedModules.length === 0) {
    return <p className="teach-panel-empty">{t('teach.lessons.empty')}</p>;
  }
  return (
    <div className="teach-program-modules">
      {populatedModules.map((module) => (
        <section key={module.id} aria-labelledby={`teach-module-${module.id}`}>
          <h3 id={`teach-module-${module.id}`}>{module.title}</h3>
          <ListView labelledBy={`teach-module-${module.id}`}>
            {module.lessons.map((lesson) => (
              <li key={lesson.id} className="ui-list-view-row teach-workspace-row">
                <div className="ui-list-view-layout">
                  <p className="ui-list-view-main">
                    <strong>{lesson.title}</strong>
                  </p>
                  <div className="ui-list-view-actions">
                    <Link
                      className="ui-button ui-button--secondary"
                      to="/teach/courses/$courseId/lessons/$lessonId"
                      params={{ courseId, lessonId: lesson.id }}
                      aria-label={t('teach.lessons.editLabel', { lesson: lesson.title })}
                    >
                      {t('teach.lessons.edit')}
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ListView>
        </section>
      ))}
    </div>
  );
}
