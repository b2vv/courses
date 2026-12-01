import { expect, type Page } from '@playwright/test';

export async function expectLessonSectionGaps(
  page: Page,
  pairs: readonly (readonly [from: string, to: string])[],
) {
  for (const [from, to] of pairs) {
    await expect
      .poll(
        async () =>
          page.locator('.course-learning-player').evaluate(
            (column, { from, to }) => {
              const start = column.querySelector(from);
              const end = column.querySelector(to);
              if (start === null || end === null) return Number.POSITIVE_INFINITY;

              const probe = document.createElement('div');
              probe.style.cssText = 'position:absolute;block-size:var(--space-8)';
              column.append(probe);
              const space = probe.getBoundingClientRect().height;
              probe.remove();
              const gap = end.getBoundingClientRect().top - start.getBoundingClientRect().bottom;
              return Math.abs(gap - space);
            },
            { from, to },
          ),
        { message: `Gap from ${from} to ${to} matches --space-8 within 1 CSS px` },
      )
      .toBeLessThanOrEqual(1);
  }
}

export const reviewSectionGaps = [
  ['.discussion-panel', '#your-review-heading'],
  ['section[aria-labelledby="your-review-heading"]', '#reviews-heading'],
] as const;
