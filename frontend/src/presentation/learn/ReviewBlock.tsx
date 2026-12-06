import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OwnReview, PublicReviewPage } from '../../contracts/course';
import { formatDate } from '../format-timestamp';
import { Button, Dialog, Link, RadioGroup, TextArea } from '../ui';
import { Reviews } from '../../modules/catalog';

const maximumRunes = 2000;
const minimumRunes = 20;

// The server counts runes after trimming (discussion/domain/review.go); UTF-16 `.length` would let ten
// emoji pass here and fail there.
function runeCount(text: string): number {
  return [...text.trim()].length;
}

export function ReviewBlock({
  own,
  canWrite = true,
  ownError = false,
  onRetryOwn = () => {},
  acknowledgement,
  writePending = false,
  publicReviewsSlug,
  reviews,
  reviewsError,
  reviewsRefreshError = false,
  hasMore,
  loadingMore,
  paginationPending = loadingMore,
  nextPageError,
  onMore,
  onRetry,
  onRetryMore,
  onSave,
  onDelete,
}: {
  own: OwnReview | undefined;
  canWrite?: boolean;
  ownError?: boolean | undefined;
  acknowledgement?: 'saved' | 'deleted' | undefined;
  writePending?: boolean;
  onRetryOwn?: (() => void) | undefined;
  publicReviewsSlug?: string | undefined;
  reviews: PublicReviewPage | undefined;
  reviewsError: boolean;
  reviewsRefreshError?: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  paginationPending?: boolean;
  nextPageError: boolean;
  onMore: () => void;
  onRetry: () => void;
  onRetryMore: () => void;
  onSave: (stars: number, body: string) => Promise<void> | undefined;
  onDelete: () => Promise<void> | undefined;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'uk';
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const inFlight = useRef(false);
  const [focusAfterSave, setFocusAfterSave] = useState<Element | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<string>();
  useLayoutEffect(() => {
    if (focusAfterSave === null) return;
    const active = document.activeElement;
    if (
      panel.current?.contains(active) ||
      (active === document.body &&
        (focusAfterSave === document.body || !focusAfterSave.isConnected))
    )
      heading.current?.focus();
  }, [focusAfterSave]);
  const [stars, setStars] = useState<string>();
  const [body, setBody] = useState('');
  const [error, setError] = useState<string>();
  const [deleteError, setDeleteError] = useState<string>();
  const choices = [1, 2, 3, 4, 5].map((value) => ({
    id: String(value),
    label: t('ratings.stars', { count: value }),
  }));
  const reviewList = publicReviewsSlug ? (
    <section aria-labelledby="reviews-heading" className="review-section">
      <h2 id="reviews-heading">{t('ratings.heading')}</h2>
      <p>
        <Link href={`/courses/${publicReviewsSlug}#reviews-heading`}>
          {t('ratings.publicReviewsLink')}
        </Link>
      </p>
    </section>
  ) : (
    <Reviews
      reviews={reviews}
      error={reviewsError}
      isRefreshError={reviewsRefreshError}
      paginationPending={paginationPending}
      otherReviews
      hasMore={hasMore}
      isLoadingMore={loadingMore}
      isNextPageError={nextPageError}
      onLoadMore={onMore}
      onRetry={onRetry}
      onRetryMore={onRetryMore}
      signedIn={false}
      ownReviewId={undefined}
      onReport={async () => {}}
    />
  );
  const review = own?.review;
  const editing = canWrite && review != null && editingReviewId === review.id;
  const eligibility = own?.eligibility;
  const warning =
    acknowledgement === 'saved'
      ? 'ratings.savedRefreshFailure'
      : acknowledgement === 'deleted'
        ? 'ratings.deletedRefreshFailure'
        : 'ratings.ownFailure';
  const refusal =
    eligibility === undefined || eligibility === 'ok'
      ? undefined
      : t(`ratings.eligibility.${eligibility}`, {
          defaultValue: t('ratings.eligibility.review_not_available'),
        });
  const openEdit = () => {
    if (review == null) return;
    setStars(String(review.stars));
    setBody(review.body);
    setError(undefined);
    setEditingReviewId(review.id);
  };
  const length = runeCount(body);
  const valid =
    stars !== undefined && stars !== '' && length >= minimumRunes && length <= maximumRunes;
  const save = async () => {
    if (!valid || writePending || inFlight.current) return;
    const origin = document.activeElement;
    const shouldRestoreFocus = origin === document.body || panel.current?.contains(origin);
    inFlight.current = true;
    try {
      const result = onSave(Number(stars), body);
      if (result === undefined) return;
      setError(undefined);
      await result;
      setEditingReviewId(undefined);
      setBody('');
      setStars(undefined);
      if (shouldRestoreFocus) setFocusAfterSave(origin);
    } catch (failure) {
      setError(
        failure instanceof Error && failure.message === 'review_removed'
          ? t('ratings.removed')
          : failure instanceof Error &&
              (failure.message === 'enrollment_required' ||
                failure.message === 'enrollment_blocked' ||
                failure.message === 'review_already_exists')
            ? t(`ratings.errors.${failure.message}`)
            : t('ratings.writeFailure'),
      );
    } finally {
      inFlight.current = false;
    }
  };
  const remove = async () => {
    if (writePending || inFlight.current) return;
    inFlight.current = true;
    try {
      const result = onDelete();
      if (result === undefined) return;
      setDeleteError(undefined);
      await result;
    } catch {
      setDeleteError(t('ratings.deleteFailure'));
    } finally {
      inFlight.current = false;
    }
  };
  const showOwnRetry = ownError && (acknowledgement !== undefined || own === undefined);
  return (
    <>
      {(canWrite || review != null || showOwnRetry) && (
        <section ref={panel} aria-labelledby="your-review-heading" className="review-section">
          <h2 ref={heading} id="your-review-heading" tabIndex={-1}>
            {t('ratings.yourHeading')}
          </h2>
          {showOwnRetry ? (
            <div role="alert">
              <p>{t(warning)}</p>
              <Button variant="secondary" onPress={onRetryOwn}>
                {t('ratings.retry')}
              </Button>
            </div>
          ) : null}
          {acknowledgement === undefined && review != null && !editing ? (
            <article>
              <p>
                <span aria-hidden="true">
                  {'★'.repeat(review.stars) + '☆'.repeat(5 - review.stars)}
                </span>
                <span className="sr-only">{t('ratings.stars', { count: review.stars })}</span>
              </p>
              <p className="review-body">{review.body}</p>
              <p className="review-progress">
                {t('ratings.progress', { percent: review.percent })}
              </p>
              <footer className="review-meta">
                <time dateTime={review.createdAt}>{formatDate(review.createdAt, locale)}</time>
                {review.editedAt ? (
                  <span> {t('ratings.edited', { date: formatDate(review.editedAt, locale) })}</span>
                ) : null}
                {/* Editing needs a current right (G4); without it the reason is shown instead of a dead button. */}
                {canWrite &&
                  (refusal === undefined ? (
                    <Button
                      variant="secondary"
                      className="review-quiet-action"
                      isDisabled={writePending}
                      onPress={openEdit}
                    >
                      {t('ratings.edit')}
                    </Button>
                  ) : (
                    <p>{refusal}</p>
                  ))}
                <Dialog
                  trigger={
                    <Button
                      variant="secondary"
                      className="review-quiet-action"
                      isDisabled={writePending}
                    >
                      {t('ratings.delete')}
                    </Button>
                  }
                  triggerLabel={t('ratings.delete')}
                  title={t('ratings.deleteTitle')}
                  closeLabel={t('common.close')}
                >
                  <p>{t('ratings.deletePrompt')}</p>
                  {deleteError ? <p role="alert">{deleteError}</p> : null}
                  <Button variant="danger" isPending={writePending} onPress={() => void remove()}>
                    {t('ratings.delete')}
                  </Button>
                </Dialog>
              </footer>
              {error ? <p role="alert">{error}</p> : null}
            </article>
          ) : null}
          {acknowledgement === undefined && review === null && refusal !== undefined ? (
            <p>{refusal}</p>
          ) : null}
          {canWrite &&
          acknowledgement === undefined &&
          eligibility === 'ok' &&
          (review === null || editing) ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <RadioGroup
                label={t('ratings.starsLabel')}
                value={stars}
                onChange={(value) => {
                  if (!writePending) setStars(value);
                }}
                options={choices}
              />
              <TextArea
                label={t('ratings.body')}
                value={body}
                onChange={setBody}
                isReadOnly={writePending}
                description={t('ratings.minimum')}
              />
              {/* The visible counter is not a live region (it would speak on every keystroke); only crossing
                the limit is announced. */}
              <span>
                {length} / {maximumRunes}
              </span>
              <output aria-live="polite" className="sr-only">
                {length > maximumRunes ? t('ratings.tooLong') : ''}
              </output>
              {error ? <p role="alert">{error}</p> : null}
              <Button type="submit" isDisabled={!valid} isPending={writePending}>
                {t('ratings.save')}
              </Button>
            </form>
          ) : null}
        </section>
      )}
      {reviewList}
    </>
  );
}
