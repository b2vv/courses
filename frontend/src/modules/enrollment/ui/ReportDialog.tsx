import { useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { EnrollmentErrorCode } from '../domain/enrollment';
import { Button, Dialog, TextArea } from '../../../presentation/ui';

const maximumReasonLength = 500;

function reportErrorKey(
  code: EnrollmentErrorCode,
):
  | 'report_already_open'
  | 'report_own_person'
  | 'report_invalid'
  | 'report_forbidden'
  | 'email_not_verified'
  | 'course_not_found'
  | 'generic' {
  switch (code) {
    case 'report_already_open':
    case 'report_own_person':
    case 'report_invalid':
    case 'report_forbidden':
    case 'email_not_verified':
    case 'course_not_found':
      return code;
    default:
      return 'generic';
  }
}

function reportFailureCode(failure: unknown): EnrollmentErrorCode {
  if (!(failure instanceof Error)) return 'dependency_unavailable';
  switch (failure.message) {
    case 'report_already_open':
    case 'report_own_person':
    case 'report_invalid':
    case 'report_forbidden':
    case 'email_not_verified':
    case 'course_not_found':
      return failure.message;
    default:
      return 'dependency_unavailable';
  }
}

export function reportErrorTranslationKey(failure: unknown) {
  return `enrollment.report.errors.${reportErrorKey(reportFailureCode(failure))}` as const;
}

export function ReportDialog({
  triggerLabel,
  triggerAriaLabel,
  title,
  target,
  explanation,
  onReport,
  onSent,
  quiet = false,
  writePending = false,
}: {
  readonly triggerLabel: string;
  readonly triggerAriaLabel?: string;
  readonly title: string;
  readonly target?: ReactNode;
  readonly explanation?: string;
  readonly onReport: (reason: string, origin: HTMLFormElement) => Promise<void | false>;
  readonly onSent: () => void;
  /** A secondary action next to a primary one: drawn as a text button, not an outlined one. */
  readonly quiet?: boolean;
  readonly writePending?: boolean;
}) {
  const { t } = useTranslation();
  const formId = useId();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<{ failure: unknown }>();
  // Go strings.TrimSpace uses Unicode White_Space (includes NEL and excludes BOM).
  const normalizedReason = reason.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '');
  const reasonLength = [...normalizedReason].length;
  const valid = reasonLength >= 1 && reasonLength <= maximumReasonLength;

  return (
    <Dialog
      triggerLabel={triggerLabel}
      trigger={
        <Button
          variant="secondary"
          {...(quiet ? { className: 'ui-button--quiet' } : {})}
          aria-label={triggerAriaLabel ?? triggerLabel}
          isPending={writePending}
        >
          {triggerLabel}
        </Button>
      }
      onOpenChange={(open) => {
        if (!open) {
          setReason('');
          setTouched(false);
          setError(undefined);
        }
      }}
      title={title}
      dismissDisabled={pending}
      closeLabel={t('enrollment.report.cancel')}
      actions={
        <Button type="submit" form={formId} isPending={pending}>
          {t('enrollment.report.submit')}
        </Button>
      }
    >
      {(close) => (
        <form
          id={formId}
          className="report-dialog-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            if (!valid || writePending || inFlight.current) return;
            inFlight.current = true;
            setPending(true);
            setError(undefined);
            const form = event.currentTarget;
            void onReport(normalizedReason, form)
              .then((result) => {
                if (result === false || !form.isConnected) return;
                close();
                onSent();
              })
              .catch((failure: unknown) => setError({ failure }))
              .finally(() => {
                inFlight.current = false;
                setPending(false);
              });
          }}
        >
          {target}
          {explanation && <p className="report-dialog-explanation">{explanation}</p>}
          <TextArea
            label={t('enrollment.report.reasonLabel')}
            value={reason}
            onChange={setReason}
            description={`${reasonLength} / ${maximumReasonLength}`}
            isRequired
            isDisabled={pending}
            isInvalid={touched && !valid}
            {...(touched && !valid
              ? {
                  errorMessage:
                    reasonLength === 0
                      ? t('enrollment.report.errors.report_invalid')
                      : t('enrollment.report.reasonTooLong', { maximum: maximumReasonLength }),
                }
              : {})}
          />
          {error === undefined ? null : (
            <p role="alert">{t(reportErrorTranslationKey(error.failure))}</p>
          )}
        </form>
      )}
    </Dialog>
  );
}
