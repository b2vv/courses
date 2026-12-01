import { Link as RouterLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  nextLesson,
  previousLesson,
  type LearningCourse,
  type LearningLesson,
} from '../../modules/playback';
import type { PurchaseErrorCode } from '../../modules/purchase';
import { Button, Link } from '../ui';
import { purchaseErrorKey } from '../../modules/purchase';

type CourseLearningViewProps = {
  readonly course: LearningCourse;
  readonly lesson: LearningLesson;
  readonly children: ReactNode;
  readonly onBuy?: (() => void) | undefined;
  readonly buying?: boolean | undefined;
  readonly buyError?: PurchaseErrorCode | undefined;
};

export function CourseLearningView({
  course,
  lesson: currentLesson,
  children,
  onBuy,
  buying = false,
  buyError,
}: CourseLearningViewProps) {
  const { t } = useTranslation();
  // The preview badge only means something to a viewer who still has locked lessons.
  const hasLocked = course.modules.some((module) => module.lessons.some((lesson) => lesson.locked));
  const previous = previousLesson(course, currentLesson.id);
  const next = nextLesson(course, currentLesson.id);
  return (
    <article className="course-learning">
      <div className="course-learning-player">
        <header className="lesson-heading">
          <a className="ui-link course-outline-jump" href="#course-outline">
            {t('learn.outline')}
          </a>
          <p className="lesson-course-title">{course.title}</p>
          <h1>{currentLesson.title}</h1>
        </header>
        {children}
        {/* Match the outline: read the course on navigation. Intent preloading would
            refresh the displayed lesson's shared course cache on hover or focus. */}
        {previous === null && next === null ? null : (
          <nav className="lesson-neighbours" aria-label={t('learn.lessonNavigation')}>
            {previous === null ? null : (
              <RouterLink
                className="ui-link lesson-neighbour"
                to="/learn/$"
                preload={false}
                params={{ _splat: `${course.slug}/${previous.id}` }}
              >
                <span className="sr-only">{t('learn.previousLesson')}</span>
                <span className="lesson-neighbour-title">
                  <span aria-hidden="true">← </span>
                  {previous.title}
                </span>
                {lessonStates(previous)}
              </RouterLink>
            )}
            {next === null ? null : (
              <RouterLink
                className="ui-link lesson-neighbour lesson-neighbour-next"
                to="/learn/$"
                preload={false}
                params={{ _splat: `${course.slug}/${next.id}` }}
              >
                <span className="sr-only">{t('learn.nextLesson')}</span>
                <span className="lesson-neighbour-title">
                  {next.title}
                  <span aria-hidden="true"> →</span>
                </span>
                {lessonStates(next)}
              </RouterLink>
            )}
          </nav>
        )}
      </div>
      <nav
        id="course-outline"
        className="course-outline"
        aria-labelledby="course-outline-heading"
        tabIndex={-1}
      >
        <header className="course-outline-heading">
          <h2 id="course-outline-heading">{t('learn.outline')}</h2>
          {/* Only for a viewer who may buy but sees no locked lesson (e.g. a paid course whose
              lessons are all preview): a student with a locked lesson buys there, and two entries
              would duplicate. An administrator never reaches here — canPurchase is false for them
              (G8). */}
          {course.canPurchase && !hasLocked && onBuy ? (
            <>
              <Button onPress={onBuy} isPending={buying}>
                {buying ? t('learn.purchase.starting') : t('learn.purchase.buy')}
              </Button>
              {buyError === undefined ? null : (
                <p role="alert">{t(`learn.purchase.errors.${purchaseErrorKey(buyError)}`)}</p>
              )}
            </>
          ) : null}
        </header>
        <ol className="course-outline-modules">
          {course.modules.map((module, moduleIndex) => (
            <li key={module.id} className="course-outline-module">
              <h3>
                <span aria-hidden="true">{String(moduleIndex + 1).padStart(2, '0')}</span>
                {module.title}
              </h3>
              <ol className="course-outline-lessons">
                {module.lessons.map((lesson, lessonIndex) => {
                  const isCurrent = lesson.id === currentLesson.id;
                  return (
                    <li key={lesson.id}>
                      <Link
                        href={`/learn/${course.slug}/${lesson.id}`}
                        className="course-outline-lesson"
                        aria-current={isCurrent ? 'page' : undefined}
                        data-current={isCurrent || undefined}
                      >
                        <span className="course-outline-number">
                          {moduleIndex + 1}.{lessonIndex + 1}
                        </span>
                        <span className="course-outline-title">{lesson.title}</span>
                        {lessonStates(lesson)}
                        {isCurrent && (
                          <span className="course-outline-state" data-state="current">
                            {t('learn.current')}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      </nav>
    </article>
  );

  function lessonStates(lesson: LearningLesson) {
    return (
      <>
        {lesson.completed && (
          <span className="course-outline-state" data-state="completed">
            {t('learn.completed')}
          </span>
        )}
        {lesson.locked && (
          <span className="course-outline-state" data-state="locked">
            {t('learn.lockedLesson')}
          </span>
        )}
        {hasLocked && lesson.isPreview && (
          <span className="course-outline-state" data-state="preview">
            {t('learn.preview')}
          </span>
        )}
      </>
    );
  }
}
