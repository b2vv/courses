import { useCallback, useRef } from 'react';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ConfirmActionDialog } from '../../../presentation/ui';

export function AuthorModerationAction({
  blocked,
  pending,
  name,
  onBlock,
  onUnblock,
  fallbackFocus,
  formatError,
}: {
  readonly blocked: boolean;
  readonly pending: boolean;
  readonly name: string;
  readonly onBlock: () => Promise<unknown>;
  readonly onUnblock: () => void;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
  readonly formatError?: (error: unknown) => string;
}) {
  const { t } = useTranslation();
  const blockButton = useRef<HTMLButtonElement>(null);
  const attachUnblock = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      // Check before React removes the focused node and wait for the replacement to mount.
      if (document.activeElement !== button) return;
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) blockButton.current?.focus();
      });
    };
  }, []);

  return (
    <>
      <ConfirmActionDialog
        trigger={
          blocked ? null : (
            <Button
              ref={blockButton}
              variant="danger"
              {...(pending ? { 'aria-disabled': true } : {})}
            >
              {t('teach.blockAuthor')}
            </Button>
          )
        }
        triggerDisabled={pending}
        title={t('confirmAction.blockAuthor', { name })}
        consequence={t('confirmAction.blockAuthorConsequence')}
        confirmLabel={t('teach.blockAuthor')}
        onConfirm={onBlock}
        {...(fallbackFocus ? { fallbackFocus } : {})}
        {...(formatError ? { formatError } : {})}
      />
      {blocked && (
        <Button ref={attachUnblock} variant="secondary" isPending={pending} onPress={onUnblock}>
          {t('teach.unblockAuthor')}
        </Button>
      )}
    </>
  );
}
