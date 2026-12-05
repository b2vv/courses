import { expect, test } from '@rstest/core';
import { render, screen, within } from '@testing-library/react';
import { MyLearningList } from './MyLearningList';

const item = {
  courseId: '10000000-0000-4000-8000-000000000001',
  slug: 'go-basics',
  title: 'Go на практиці',
  state: 'active' as const,
  progressPercent: 40,
  enrolledAt: '2026-10-07T10:00:00Z',
};

test.each([
  { progressPercent: 40, lessonCount: undefined, action: 'Продовжити' },
  { progressPercent: 0, lessonCount: 2, action: 'Почати' },
])(
  'shows progress and the $action action at $progressPercent percent',
  ({ progressPercent, lessonCount, action }) => {
    render(
      <MyLearningList
        items={[
          { ...item, progressPercent, ...(lessonCount === undefined ? {} : { lessonCount }) },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Моє навчання' })).toBeTruthy();
    expect(screen.getByRole('link', { name: item.title }).getAttribute('href')).toBe(
      '/learn/go-basics',
    );
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      String(progressPercent),
    );
    const start = screen.getByRole('link', { name: action });
    expect(start.getAttribute('href')).toBe('/learn/go-basics');
    expect(start.classList.contains('ui-button')).toBe(true);
    expect(start.classList.contains('ui-button--primary')).toBe(true);
    expect(screen.queryByText('Ви учасник')).toBeNull();
    expect(screen.queryByText('Скоро буде')).toBeNull();
  },
);

test('a course with no lessons keeps its title link and shows coming soon in place of progress and the action', () => {
  render(<MyLearningList items={[{ ...item, progressPercent: 0, lessonCount: 0 }]} />);
  expect(screen.getByText('Скоро буде')).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([item.title]);
  expect(screen.getByRole('link', { name: item.title }).getAttribute('href')).toBe(
    '/learn/go-basics',
  );
});

test('shows a blocked membership note and an empty-state catalog action', () => {
  const { rerender } = render(<MyLearningList items={[{ ...item, state: 'blocked' }]} />);
  expect(screen.getByText('Доступ обмежено')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Продовжити' })).toBeTruthy();
  expect(
    within(screen.getByRole('region', { name: 'Моє навчання' })).getByRole('status').textContent,
  ).toContain('Матеріали курсу доступні. Коментувати й писати відгуки не можна.');
  rerender(<MyLearningList items={[]} />);
  expect(screen.getByText('Ви ще не записалися на жоден курс.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Переглянути курси' }).getAttribute('href')).toBe(
    '/courses',
  );
});
