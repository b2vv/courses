import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { Button } from '../../../presentation/ui';

export function TeachListPagination({
  list,
  heading,
  label,
  error,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  readonly list: RefObject<HTMLUListElement | null>;
  readonly heading: RefObject<HTMLHeadingElement | null>;
  readonly label: string;
  readonly error: string | undefined;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly onLoadMore: () => void;
}) {
  const previousRows = useRef<ReadonlySet<Element> | null>(null);
  const removedWhileFocused = useRef(false);
  const attachButton = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    // Read focus before the browser has a chance to move it when the button disappears.
    return () => {
      removedWhileFocused.current = document.activeElement === button;
    };
  }, []);

  useLayoutEffect(() => {
    if (hasNextPage) return;
    const previous = previousRows.current;
    previousRows.current = null;
    if (!removedWhileFocused.current || document.activeElement !== document.body) {
      return;
    }
    const row =
      previous && Array.from(list.current?.children ?? []).find((child) => !previous.has(child));
    (row instanceof HTMLLIElement ? row : heading.current)?.focus();
  }, [hasNextPage, heading, list]);

  if (!hasNextPage) return null;
  return (
    <div className="teach-list-pagination">
      {error && <p role="alert">{error}</p>}
      <Button
        ref={attachButton}
        variant="secondary"
        isPending={isFetchingNextPage}
        onPress={() => {
          previousRows.current = new Set(list.current?.children);
          onLoadMore();
        }}
      >
        {label}
      </Button>
    </div>
  );
}
