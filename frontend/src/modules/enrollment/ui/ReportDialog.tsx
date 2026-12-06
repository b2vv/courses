import { useRef, useState } from 'react';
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
  onReport,
  onSent,
  quiet = false,
}: {
  readonly triggerLabel: string;
  readonly triggerAriaLabel?: string;
  readonly onReport: (reason: string) => Promise<void>;
  readonly onSent: () => void;
  /** A secondary action next to a primary one: drawn as a text button, not an outlined one. */
  readonly quiet?: boolean;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<{ failure: unknown }>();
  const valid = reason.trim().length >= 1 && reason.trim().length <= maximumReasonLength;

  return (
    <Dialog
      triggerLabel={triggerLabel}
      {...(triggerAriaLabel ? { triggerAriaLabel } : {})}
      {...(quiet
        ? {
            trigger: (
              <Button
                variant="secondary"
                className="ui-button--quiet"
                aria-label={triggerAriaLabel ?? triggerLabel}
              >
                {triggerLabel}
              </Button>
            ),
          }
        : {})}
      title={triggerLabel}
      dismissDisabled={pending}
      closeLabel={t('enrollment.report.cancel')}
    >
      {(close) => (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setTouched(true);
            if (!valid || inFlight.current) return;
            inFlight.current = true;
            setPending(true);
            setError(undefined);
            void onReport(reason.trim())
              .then(() => {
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
          <TextArea
            label={t('enrollment.report.reasonLabel')}
            value={reason}
            onChange={setReason}
            maxLength={maximumReasonLength}
            isRequired
            isDisabled={pending}
            isInvalid={touched && !valid}
            {...(touched && !valid
              ? { errorMessage: t('enrollment.report.errors.report_invalid') }
              : {})}
          />
          <Button type="submit" isPending={pending}>
            {t('enrollment.report.submit')}
          </Button>
          {error === undefined ? null : (
            <p role="alert">{t(reportErrorTranslationKey(error.failure))}</p>
          )}
        </form>
      )}
    </Dialog>
  );
}
