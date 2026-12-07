import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';

export function AuthorModerationAction({
  blocked,
  pending,
  name,
  rowName,
  onBlock,
  onUnblock,
  fallbackFocus,
  formatError,
}: {
  readonly blocked: boolean;
  readonly pending: boolean;
  readonly name: string;
  readonly rowName: string;
  readonly onBlock: (origin: Element) => Promise<unknown>;
  readonly onUnblock: () => void | Promise<unknown>;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
  readonly formatError?: (error: unknown) => string;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string>();

  async function unblock() {
    setError(undefined);
    try {
      await onUnblock();
    } catch (failure) {
      setError(formatError?.(failure) ?? t('confirmAction.failure'));
    }
  }
  const { replacementButton: blockButton, attachPreviousButton: attachUnblock } =
    useReplacementButtonFocus();

  return (
    <>
      {!blocked && (
        <ConfirmActionDialog
          trigger={
            <Button
              ref={blockButton}
              variant="danger"
              aria-label={`${t('teach.blockAuthor')} · ${rowName}`}
              {...(pending ? { 'aria-disabled': true } : {})}
            >
              {t('teach.blockAuthor')}
            </Button>
          }
          triggerDisabled={pending}
          title={t('confirmAction.blockAuthor', { name })}
          consequence={t('confirmAction.blockAuthorConsequence')}
          confirmLabel={t('teach.blockAuthor')}
          onConfirm={onBlock}
          {...(fallbackFocus ? { fallbackFocus } : {})}
          {...(formatError ? { formatError } : {})}
        />
      )}
      {blocked && (
        <Button
          ref={attachUnblock}
          variant="secondary"
          aria-label={`${t('teach.unblockAuthor')} · ${rowName}`}
          isPending={pending}
          onPress={() => void unblock()}
        >
          {t('teach.unblockAuthor')}
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function useReplacementButtonFocus() {
  const replacementButton = useRef<HTMLButtonElement>(null);
  const attachPreviousButton = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      // Check before React removes the focused node and wait for the replacement to mount.
      if (document.activeElement !== button) return;
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) replacementButton.current?.focus();
      });
    };
  }, []);

  return { replacementButton, attachPreviousButton };
}
