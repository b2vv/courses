import { Link as RouterLink } from '@tanstack/react-router';
import type { CourseDetail } from '../../../contracts/course';
import type { PublicReviewPage } from '../../../contracts/course';
import type { EnrollmentErrorCode } from '../../enrollment';
import type { PurchaseErrorCode } from '../../purchase';
import { PurchaseErrorMessage } from '../../purchase';
import { Button, Link } from '../../../presentation/ui';
import { useTranslation } from 'react-i18next';
import { useLayoutEffect, useRef, useState } from 'react';
import { RatingSummary } from './RatingSummary';
import { formatDate } from '../../../presentation/format-timestamp';
import { formatPrice } from '../../../presentation/format-price';
import { ReportDialog } from '../../enrollment';
import { lessonTotal, type CourseAction } from './course-action';

export function CourseView({
  course,
  action = { kind: 'checking' },
  reviews,
  reviewsError = false,
  hasMore = false,
  isLoadingMore = false,
  isNextPageError = false,
  onLoadMore = () => {},
  onRetry = () => {},
  onRetryMore = () => {},
  signedIn = false,
  enrolling = false,
  enrollError,
  onEnroll = () => {},
  buying = false,
  buyError,
  onBuy = () => {},
  onRetryAccess = () => {},
  onReportLecturer = () => Promise.resolve(),
  ownReviewId,
  onReport = () => Promise.resolve(),
}: {
  course: CourseDetail;
  /** The action box's state, decided by `courseAction` (plan §16 table A1–A9). */
  action?: CourseAction | undefined;
  reviews?: PublicReviewPage | undefined;
  reviewsError?: boolean | undefined;
  hasMore?: boolean | undefined;
  isLoadingMore?: boolean | undefined;
  isNextPageError?: boolean | undefined;
  onLoadMore?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
  onRetryMore?: (() => void) | undefined;
  signedIn?: boolean | undefined;
  enrolling?: boolean | undefined;
  enrollError?: EnrollmentErrorCode | undefined;
  onEnroll?: (() => void) | undefined;
  buying?: boolean | undefined;
  buyError?: PurchaseErrorCode | undefined;
  onBuy?: (() => void) | undefined;
  onRetryAccess?: (() => void) | undefined;
  onReportLecturer?: ((reason: string) => Promise<void>) | undefined;
  ownReviewId?: string | undefined;
  onReport?: ((id: string) => Promise<void>) | undefined;
}) {
  const { t } = useTranslation();
  const comingSoon = lessonTotal(course) === 0;
  const markLockedLessons =
    action.kind === 'sign-in' ||
    action.kind === 'enroll' ||
    action.kind === 'buy' ||
    action.kind === 'coming-soon';
  return (
    <article className="course-detail">
      <div className="detail-hero">
        <div className="detail-heading">
          <Link href="/courses">{t('course.all')}</Link>
          <h1>{course.title}</h1>
          {/* The same line the catalog card shows: coming soon without lessons, else the rating
              (C3 #7). */}
          <p className="detail-meta">
            {comingSoon ? (
              <span className="ui-pill ui-pill--neutral">{t('catalog.comingSoon')}</span>
            ) : (
              <RatingSummary rating={course.rating ?? null} />
            )}
          </p>
          <p className="lede">{course.summary}</p>
        </div>
        <CourseActionBox
          course={course}
          action={action}
          enrolling={enrolling}
          enrollError={enrollError}
          onEnroll={onEnroll}
          buying={buying}
          buyError={buyError}
          onBuy={onBuy}
          onRetryAccess={onRetryAccess}
          onReportLecturer={onReportLecturer}
        />
      </div>
      <div className="detail-body">
        <div className="detail-main">
          <section>
            <h2>{t('course.about')}</h2>
            <p className="description">{course.description}</p>
          </section>
          {course.program.length > 0 && (
            <CourseProgram course={course} markLockedLessons={markLockedLessons} />
          )}
          <Reviews
            reviews={reviews}
            error={reviewsError}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            isNextPageError={isNextPageError}
            onLoadMore={onLoadMore}
            onRetry={onRetry}
            onRetryMore={onRetryMore}
            signedIn={signedIn}
            ownReviewId={ownReviewId}
            onReport={onReport}
          />
        </div>
      </div>
    </article>
  );
}

function CourseProgram({
  course,
  markLockedLessons,
}: {
  readonly course: CourseDetail;
  readonly markLockedLessons: boolean;
}) {
  const { t } = useTranslation();
  const moduleOffsets: number[] = [];
  let offset = 0;
  for (const module of course.program) {
    moduleOffsets.push(offset);
    offset += module.lessons.length;
  }
  return (
    <section className="program">
      <h2>{t('course.program')}</h2>
      <ol className="course-program">
        {course.program.map((module, moduleIndex) => (
          <li key={`${module.title}-${moduleIndex}`}>
            <h3>{module.title}</h3>
            {module.lessons.length > 0 && (
              <ol>
                {module.lessons.map((lesson, lessonIndex) => {
                  const number = (moduleOffsets[moduleIndex] ?? 0) + lessonIndex + 1;
                  return (
                    <li key={`${lesson.title}-${lessonIndex}`}>
                      {lesson.isPreview ? (
                        <>
                          <RouterLink
                            className="ui-link course-preview-link"
                            to="/learn/$"
                            params={{ _splat: course.slug }}
                            search={{ preview: number, rev: course.updatedAt }}
                            preload={false}
                            aria-label={t('course.previewLesson', { title: lesson.title })}
                          >
                            {lesson.title}
                          </RouterLink>
                          {' · '}
                          <span>{t('course.preview')}</span>
                        </>
                      ) : (
                        <>
                          {lesson.title}
                          {markLockedLessons && (
                            <>
                              <svg
                                aria-hidden="true"
                                className="course-program-lock"
                                viewBox="0 0 16 16"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                              >
                                <rect x="3" y="7" width="10" height="7" rx="1.5" />
                                <path d="M5 7V5a3 3 0 0 1 6 0v2" />
                              </svg>
                              <span className="ui-visually-hidden">{t('course.lessonLocked')}</span>
                            </>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function CourseActionBox({
  course,
  action,
  enrolling,
  enrollError,
  onEnroll,
  buying,
  buyError,
  onBuy,
  onRetryAccess,
  onReportLecturer,
}: {
  course: CourseDetail;
  action: CourseAction;
  enrolling: boolean;
  enrollError: EnrollmentErrorCode | undefined;
  onEnroll: () => void;
  buying: boolean;
  buyError: PurchaseErrorCode | undefined;
  onBuy: () => void;
  onRetryAccess: () => void;
  onReportLecturer: (reason: string) => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const [reportsSent, setReportsSent] = useState(0);
  const price = (
    <p className="course-box-price">
      {course.price === null ? t('catalog.free') : formatPrice(course.price, i18n.resolvedLanguage)}
    </p>
  );
  const soon = (
    <>
      <span className="ui-pill ui-pill--neutral course-box-soon">{t('catalog.comingSoon')}</span>
      <p>{t('course.comingSoonHint')}</p>
    </>
  );
  const returnTo = encodeURIComponent(`/courses/${course.slug}`);
  switch (action.kind) {
    case 'checking':
      return (
        <aside className="availability">
          <h2>{t('course.learningTitle')}</h2>
          <output>{t('course.checking')}</output>
        </aside>
      );
    case 'unavailable':
      return (
        <aside className="availability">
          <h2>{t('course.learningTitle')}</h2>
          <div role="alert" className="course-box-alert">
            <p>{t('course.accessFailed')}</p>
            <Button variant="secondary" onPress={onRetryAccess}>
              {t('common.retry')}
            </Button>
          </div>
        </aside>
      );
    case 'owner':
      return (
        <aside className="availability">
          <h2>{t('course.ownerTitle')}</h2>
          {action.comingSoon ? soon : null}
          <a className="ui-button ui-button--primary" href={`/teach/courses/${course.id}`}>
            {t('course.edit')}
          </a>
        </aside>
      );
    case 'admin':
      // G8 (Lo19): an administrator is not a learner; they open the course without enrolling.
      return (
        <aside className="availability">
          <h2>{t('course.learningTitle')}</h2>
          {action.comingSoon ? (
            soon
          ) : (
            <Link href={`/learn/${course.slug}`} className="ui-button ui-button--primary">
              {t('course.startLearning')}
            </Link>
          )}
        </aside>
      );
    case 'member':
      return (
        <aside className="availability">
          <h2>{t('enrollment.member')}</h2>
          {action.blocked && <output>{t('enrollment.blockedNote')}</output>}
          {action.comingSoon ? (
            soon
          ) : (
            <Link href={`/learn/${course.slug}`} className="ui-button ui-button--primary">
              {t('enrollment.startLearning')}
            </Link>
          )}
          {/* A complaint is a rare, secondary action: a text button set apart below the main
              one, never heavier than it (C3 #3). */}
          <div className="course-box-secondary">
            <ReportDialog
              quiet
              triggerLabel={t('enrollment.report.lecturer')}
              title={t('enrollment.report.lecturer')}
              onReport={(reason) => onReportLecturer(reason)}
              onSent={() => setReportsSent((count) => count + 1)}
            />
            <div
              role={reportsSent > 0 ? 'status' : undefined}
              aria-live="polite"
              aria-relevant="additions"
            >
              {reportsSent > 0 && <span key={reportsSent}>{t('enrollment.report.sent')}</span>}
            </div>
          </div>
        </aside>
      );
    case 'coming-soon':
      return (
        <aside className="availability">
          <h2>{t('catalog.comingSoon')}</h2>
          {price}
          <p>{t('course.comingSoonHint')}</p>
        </aside>
      );
    case 'sign-in':
      return (
        <aside className="availability">
          <h2>{t('course.learningTitle')}</h2>
          {price}
          <a className="ui-button ui-button--primary" href={`/login?returnTo=${returnTo}`}>
            {action.paid ? t('course.signInToBuy') : t('course.signInToEnroll')}
          </a>
        </aside>
      );
    case 'enroll':
      return (
        <aside className="availability">
          <h2>{t('course.learningTitle')}</h2>
          {price}
          <p>{t('course.learningHint')}</p>
          {/* Keep focus on this control while the request is in flight. */}
          <Button type="button" onPress={onEnroll} isPending={enrolling}>
            {t('enrollment.enroll')}
          </Button>
          {enrollError !== undefined && enrollError !== 'authentication_required' && (
            <p role="alert">
              {t(`enrollment.errors.${enrollErrorKey(enrollError)}`)}
              {enrollError === 'email_not_verified' && (
                <>
                  {' '}
                  <Link href="/verify-email">{t('verify.resendLink')}</Link>
                </>
              )}
            </p>
          )}
        </aside>
      );
    case 'buy':
      return (
        <aside className="availability">
          <h2>{t('course.learningTitle')}</h2>
          {price}
          <Button type="button" onPress={onBuy} isPending={buying}>
            {t('learn.purchase.buy')}
          </Button>
          {buyError !== undefined && buyError !== 'authentication_required' && (
            <p role="alert">
              {/* A paid course that cannot be bought again (revoked by an administrator) is
                  refused by design: say so, not "no connection". */}
              {buyError === 'course_already_owned' ? (
                t('learn.purchase.errors.notPurchasable')
              ) : (
                <PurchaseErrorMessage code={buyError} />
              )}
            </p>
          )}
        </aside>
      );
  }
}

export function enrollErrorKey(
  code: EnrollmentErrorCode,
):
  | 'membership_conflict'
  | 'enrollment_required'
  | 'enrollment_blocked'
  | 'course_not_enrollable'
  | 'enrollment_forbidden'
  | 'course_already_owned'
  | 'email_not_verified'
  | 'admin_not_learner'
  | 'generic' {
  switch (code) {
    case 'membership_conflict':
    case 'enrollment_required':
    case 'enrollment_blocked':
    case 'course_not_enrollable':
    case 'enrollment_forbidden':
    case 'course_already_owned':
    case 'email_not_verified':
    case 'admin_not_learner':
      return code;
    default:
      return 'generic';
  }
}

export function Reviews({
  reviews,
  error,
  hasMore,
  isLoadingMore,
  isNextPageError,
  isRefreshError = false,
  paginationPending = isLoadingMore,
  otherReviews = false,
  onLoadMore,
  onRetry,
  onRetryMore,
  signedIn,
  ownReviewId,
  onReport,
}: {
  reviews: PublicReviewPage | undefined;
  error: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  isNextPageError: boolean;
  isRefreshError?: boolean;
  paginationPending?: boolean;
  otherReviews?: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  onRetryMore: () => void;
  signedIn: boolean;
  ownReviewId: string | undefined;
  onReport: (id: string) => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const focusedRow = useRef<HTMLElement | null>(null);
  const pageRequest = useRef<{
    origin: HTMLElement | null;
    ids: Set<string>;
    cursor: string | null | undefined;
  } | null>(null);
  const status = useRef<HTMLSpanElement>(null);
  const items = reviews?.items;

  useLayoutEffect(() => {
    const rememberRow = (event: FocusEvent) => {
      const target = event.target;
      focusedRow.current =
        target instanceof HTMLElement && list.current?.contains(target)
          ? target.closest<HTMLElement>('[data-review-id]')
          : null;
    };
    document.addEventListener('focusin', rememberRow);
    return () => document.removeEventListener('focusin', rememberRow);
  }, []);

  useLayoutEffect(() => {
    const active = document.activeElement;
    const request = pageRequest.current;
    if (
      request !== null &&
      request.cursor !== reviews?.nextCursor &&
      !paginationPending &&
      !isNextPageError
    ) {
      pageRequest.current = null;
      const added = Array.from(list.current?.children ?? []).filter(
        (row) => row instanceof HTMLElement && !request.ids.has(row.dataset.reviewId ?? ''),
      );
      if (status.current !== null)
        status.current.textContent = hasMore
          ? t('ratings.loadedMore', { count: added.length })
          : t('ratings.allShown');
      if (active === document.body && request.origin !== null && !request.origin.isConnected) {
        const first = added[0];
        (more.current ?? (first instanceof HTMLElement ? first : heading.current))?.focus();
        return;
      }
    }
    if (focusedRow.current !== null && !focusedRow.current.isConnected) {
      focusedRow.current = null;
      if (active === document.body) heading.current?.focus();
    }
  });

  const requestPage = (action: () => void, target: Element) => {
    if (paginationPending) return;
    const focused = document.activeElement;
    pageRequest.current = {
      origin: focused instanceof HTMLElement && focused === target ? focused : null,
      ids: new Set(items?.map((review) => review.id)),
      cursor: reviews?.nextCursor,
    };
    action();
  };
  return (
    <section aria-labelledby="reviews-heading" className="review-section">
      <h2 ref={heading} id="reviews-heading" tabIndex={-1}>
        {t('ratings.heading')}
      </h2>
      {(error && items === undefined) || isRefreshError ? (
        <div role="alert">
          <p>{t(isRefreshError ? 'ratings.refreshFailure' : 'ratings.failure')}</p>
          <Button variant="secondary" onPress={onRetry}>
            {t('ratings.retry')}
          </Button>
        </div>
      ) : null}
      {items?.length === 0 ? (
        <p>{t(otherReviews ? 'ratings.emptyOthers' : 'ratings.empty')}</p>
      ) : items === undefined ? null : (
        <ol ref={list} aria-label={t('ratings.list')} className="review-list">
          {items.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              signedIn={signedIn}
              ownReviewId={ownReviewId}
              onReport={onReport}
              locale={i18n.resolvedLanguage ?? 'uk'}
            />
          ))}
        </ol>
      )}
      {hasMore ? (
        <>
          <Button
            variant="secondary"
            isPending={paginationPending}
            ref={more}
            onPress={(event) => requestPage(onLoadMore, event.target)}
          >
            {t('ratings.more')}
          </Button>
          {isNextPageError ? (
            <div role="alert">
              <p>{t('ratings.failure')}</p>
              <Button
                variant="secondary"
                isPending={paginationPending}
                onPress={(event) => requestPage(onRetryMore, event.target)}
              >
                {t('ratings.retry')}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
      {/* Only with a loaded list, as before LD-e: a page without reviews must not gain a second
          `role="status"` that other lookups count (AGENTS.md, globally counted instances). */}
      {items === undefined ? null : (
        <output aria-live="polite" className="sr-only">
          <span ref={status} />
          {isLoadingMore ? t('ratings.loading') : ''}
        </output>
      )}
    </section>
  );
}

function ReviewCard({
  review,
  signedIn,
  ownReviewId,
  onReport,
  locale,
}: {
  review: PublicReviewPage['items'][number];
  signedIn: boolean;
  ownReviewId: string | undefined;
  onReport: (id: string) => Promise<void>;
  locale: string;
}) {
  const { t } = useTranslation();
  const [reported, setReported] = useState(false);
  const [reportError, setReportError] = useState<string>();
  const [isReporting, setIsReporting] = useState(false);
  return (
    <li data-review-id={review.id} tabIndex={-1}>
      <article>
        <header className="review-meta">
          <strong>{review.authorDisplayName ?? t('ratings.formerAuthor')}</strong>
          <span aria-hidden="true">{'★'.repeat(review.stars) + '☆'.repeat(5 - review.stars)}</span>
          <span className="sr-only">{t('ratings.stars', { count: review.stars })}</span>
          <time dateTime={review.createdAt}>{formatDate(review.createdAt, locale)}</time>
          {review.editedAt ? (
            <span>{t('ratings.edited', { date: formatDate(review.editedAt, locale) })}</span>
          ) : null}
          {review.id === ownReviewId ? <span>{t('ratings.yourHeading')}</span> : null}
        </header>
        <p className="review-body">{review.body}</p>
        <p className="review-progress">{t('ratings.progress', { percent: review.percent })}</p>
        {signedIn && review.id !== ownReviewId ? (
          <Button
            variant="secondary"
            className="review-quiet-action"
            // Never natively disabled while focused (focus would drop to <body>): pending while sending, then
            // the press is a no-op once the report is sent.
            isPending={isReporting}
            onPress={() =>
              reported
                ? undefined
                : void (setIsReporting(true), onReport(review.id))
                    .then(() => {
                      setReported(true);
                      setReportError(undefined);
                    })
                    .catch((error: unknown) =>
                      setReportError(
                        error instanceof Error && error.message === 'report_own_review'
                          ? t('ratings.ownReportError')
                          : error instanceof Error &&
                              (error.message === 'enrollment_required' ||
                                error.message === 'enrollment_blocked')
                            ? t(`ratings.errors.${error.message}`)
                            : t('ratings.reportError'),
                      ),
                    )
                    .finally(() => setIsReporting(false))
            }
          >
            {isReporting
              ? t('ratings.reporting')
              : reported
                ? t('ratings.reported')
                : t('ratings.report')}
          </Button>
        ) : null}
        {reportError === undefined ? null : <p role="alert">{reportError}</p>}
      </article>
    </li>
  );
}
