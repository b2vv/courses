import { useTranslation } from 'react-i18next';
import type { MembershipCard } from '../../modules/enrollment';
import { EmptyState, Link, ProgressBar } from '../ui';

export function MyLearningList({ items }: { readonly items: readonly MembershipCard[] }) {
  const { t } = useTranslation();
  if (items.length === 0)
    return (
      <EmptyState title={t('enrollment.myLearning.title')}>
        <p>{t('enrollment.myLearning.empty')}</p>
        <Link href="/courses">{t('enrollment.myLearning.browse')}</Link>
      </EmptyState>
    );
  return (
    <section aria-labelledby="my-learning-title">
      <h1 id="my-learning-title">{t('enrollment.myLearning.title')}</h1>
      <ul className="my-learning-list">
        {items.map((item) => {
          const href = `/learn/${item.slug}`;
          return (
            <li key={item.courseId} className="my-learning-card">
              <h2>
                <Link href={href}>{item.title}</Link>
              </h2>
              {item.state === 'blocked' && (
                <>
                  <p className="ui-pill ui-pill--warning">{t('enrollment.myLearning.blocked')}</p>
                  <output>{t('enrollment.blockedNote')}</output>
                </>
              )}
              {item.lessonCount === 0 ? (
                <p>{t('catalog.comingSoon')}</p>
              ) : (
                <>
                  <ProgressBar
                    label={t('enrollment.progressLabel')}
                    value={item.progressPercent}
                    minValue={0}
                    maxValue={100}
                    valueLabel={t('enrollment.progress', { percent: item.progressPercent })}
                  />
                  <Link href={href} className="ui-button ui-button--primary">
                    {t(
                      item.progressPercent > 0
                        ? 'enrollment.myLearning.continue'
                        : 'enrollment.myLearning.start',
                    )}
                  </Link>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
