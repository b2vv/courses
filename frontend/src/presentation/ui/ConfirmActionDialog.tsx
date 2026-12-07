import { useEffect, useId, useRef, useState } from 'react';
import type { ReactElement, RefObject } from 'react';
import { Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Button } from './controls';

type Props = {
  readonly trigger: ReactElement | null;
  readonly title: string;
  readonly consequence: string;
  readonly confirmLabel: string;
  readonly onConfirm: (origin: Element) => Promise<unknown>;
  readonly formatError?: (error: unknown) => string;
  readonly triggerDisabled?: boolean;
  readonly confirmDisabled?: boolean;
  readonly fallbackFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | null);
};

export function ConfirmActionDialog({
  trigger,
  title,
  consequence,
  confirmLabel,
  onConfirm,
  formatError,
  triggerDisabled = false,
  confirmDisabled = false,
  fallbackFocus,
}: Props) {
  const { t } = useTranslation();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  async function confirm(close: () => void, origin: Element) {
    if (inFlight.current || confirmDisabled) return;
    inFlight.current = true;
    setPending(true);
    setError(undefined);
    try {
      await onConfirm(origin);
      close();
    } catch (failure) {
      setError(formatError?.(failure) ?? t('confirmAction.failure'));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <DialogTrigger
      isOpen={open}
      onOpenChange={(next) => {
        if (next && triggerDisabled) return;
        setError(undefined);
        setOpen(next);
      }}
    >
      {trigger}
      <ModalOverlay className="ui-modal-overlay" isKeyboardDismissDisabled={pending}>
        <Modal className="ui-modal">
          <Dialog className="ui-dialog ui-confirm-dialog" aria-describedby={descriptionId}>
            {({ close }) => (
              <>
                {fallbackFocus && <RestoreMissingTriggerFocus target={fallbackFocus} />}
                <Heading slot="title">{title}</Heading>
                <p id={descriptionId} className="ui-confirm-dialog-consequence">
                  {consequence}
                </p>
                {pending && <output>{t('confirmAction.pending')}</output>}
                {error && <p role="alert">{error}</p>}
                <div className="ui-dialog-actions">
                  <CancelButton
                    label={t('common.cancel')}
                    pending={pending}
                    onCancel={() => {
                      if (!inFlight.current) close();
                    }}
                  />
                  <Button
                    variant="danger"
                    {...(pending || confirmDisabled ? { 'aria-disabled': true } : {})}
                    onPress={(event) => void confirm(close, event.target)}
                  >
                    {confirmLabel}
                  </Button>
                </div>
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

function CancelButton({
  label,
  pending,
  onCancel,
}: {
  label: string;
  pending: boolean;
  onCancel: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Move focus after React Aria has initialized the portal's focus scope.
    const frame = requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <Button
      ref={button}
      variant="secondary"
      {...(pending ? { 'aria-disabled': true } : {})}
      onPress={onCancel}
    >
      {label}
    </Button>
  );
}

function RestoreMissingTriggerFocus({ target }: { target: NonNullable<Props['fallbackFocus']> }) {
  // Give React Aria's FocusScope the first chance to restore focus to the trigger.
  useEffect(
    () => () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          const element = typeof target === 'function' ? target() : target.current;
          element?.focus();
        }
      });
    },
    [target],
  );
  return null;
}
