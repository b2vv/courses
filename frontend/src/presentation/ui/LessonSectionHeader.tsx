import type { RefObject } from 'react';

export function LessonSectionHeader({
  title,
  status,
  headingRef,
}: {
  title: string;
  status: string;
  headingRef?: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <div className="lesson-section-heading">
      <h4 {...(headingRef ? { ref: headingRef, tabIndex: -1 } : {})}>{title}</h4>
      <p>{status}</p>
    </div>
  );
}
