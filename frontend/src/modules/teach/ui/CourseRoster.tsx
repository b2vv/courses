import { useTranslation } from 'react-i18next';
import type { RosterEntry } from '../../enrollment';
import { Button, ConfirmActionDialog, ListView, ProgressBar } from '../../../presentation/ui';
import { ReportDialog } from '../../enrollment';
import { useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useReplacementButtonFocus } from './AuthorModerationAction';
import { TeachListPagination } from './TeachListPagination';
import { formatWorkspaceDate } from './format-workspace-date';
import { runLocalWrite, type WorkspaceWrite } from './workspace-write';

type CourseRosterProps = {
  readonly entries: readonly RosterEntry[];
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly hasNextPage: boolean;
  readonly isFetchNextPageError?: boolean;
  readonly isFetchingNextPage: boolean;
  readonly isWritePending?: (target: string, kind: 'block' | 'report') => boolean;
  readonly onRetry: () => void;
  readonly onLoadMore: () => void;
  readonly onBlock: (userId: string) => Promise<unknown>;
  readonly onUnblock: (userId: string) => void | Promise<unknown>;
  readonly runWrite?: WorkspaceWrite;
  readonly onReportStudent: (userId: string, reason: string) => Promise<void>;
};

export function enrollmentErrorKey(error: unknown): string {
  const code =
    error instanceof Error ? error.message : typeof error === 'string' ? error : undefined;
  switch (code) {
    case 'membership_conflict':
    case 'grant_transition_invalid':
    case 'enrollment_forbidden':
    case 'invalid_request':
    case 'authentication_required':
    case 'dependency_unavailable':
      return code;
    default:
      return 'generic';
  }
}

export function CourseRoster({
  entries,
  isLoading,
  error,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError = false,
  isWritePending,
  onRetry,
  onLoadMore,
  onBlock,
  onUnblock,
  onReportStudent,
  runWrite = runLocalWrite,
}: CourseRosterProps) {
  const { t, i18n } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const [reportsSent, setReportsSent] = useState(0);
  const errorCode = enrollmentErrorKey(error);
  const list = useRef<HTMLUListElement>(null);
  const rows = entries.map((entry) => {
    const name = entry.displayName || t('ratings.formerAuthor');
    const enrollmentDate = formatWorkspaceDate(entry.enrolledAt, i18n.resolvedLanguage);
    const progressLabel = t('enrollment.progress', { percent: entry.progressPercent });
    return {
      entry,
      name,
      enrollmentDate,
      progressLabel,
      rowName: [name, enrollmentDate, progressLabel].join(' · '),
    };
  });
  return (
    <section aria-labelledby="teach-roster-heading" className="teach-section">
      <h2 id="teach-roster-heading" ref={heading} tabIndex={-1}>
        {t('enrollment.roster.title')}
      </h2>
      {isLoading ? <output>{t('common.loading')}</output> : null}
      {error && !isFetchNextPageError ? (
        <div role="alert">
          <p>{t(`enrollment.errors.${errorCode}`)}</p>
          <Button onPress={onRetry}>{t('common.retry')}</Button>
        </div>
      ) : null}
      {!isLoading && error === null && entries.length === 0 ? (
        <p className="teach-panel-empty">{t('enrollment.roster.empty')}</p>
      ) : null}
      {entries.length > 0 ? (
        <ListView labelledBy="teach-roster-heading" ref={list}>
          {rows.map(({ entry, name, enrollmentDate, progressLabel, rowName }, index) => (
            <RosterRow
              key={entry.userId}
              entry={entry}
              name={name}
              enrollmentDate={enrollmentDate}
              progressLabel={progressLabel}
              rowName={rowName}
              hasDuplicate={rows.some(
                (other, otherIndex) => otherIndex !== index && other.rowName === rowName,
              )}
              hasNextPage={hasNextPage}
              runWrite={runWrite}
              pending={isWritePending?.(entry.userId, 'block') ?? false}
              reportPending={isWritePending?.(entry.userId, 'report') ?? false}
              heading={heading}
              onBlock={() => onBlock(entry.userId)}
              onUnblock={() => onUnblock(entry.userId)}
              onReport={(reason) => onReportStudent(entry.userId, reason)}
              onSent={() => setReportsSent((count) => count + 1)}
            />
          ))}
        </ListView>
      ) : null}
      <div
        role={reportsSent > 0 ? 'status' : undefined}
        aria-live="polite"
        aria-relevant="additions"
      >
        {reportsSent > 0 && <span key={reportsSent}>{t('enrollment.report.sent')}</span>}
      </div>
      <TeachListPagination
        list={list}
        heading={heading}
        label={t('enrollment.roster.more')}
        error={isFetchNextPageError ? t(`enrollment.errors.${errorCode}`) : undefined}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </section>
  );
}

function RosterRow({
  entry,
  name,
  enrollmentDate,
  progressLabel,
  rowName,
  hasDuplicate,
  hasNextPage,
  runWrite,
  pending,
  reportPending,
  heading,
  onBlock,
  onUnblock,
  onReport,
  onSent,
}: {
  readonly entry: RosterEntry;
  readonly name: string;
  readonly enrollmentDate: string;
  readonly progressLabel: string;
  readonly rowName: string;
  readonly hasDuplicate: boolean;
  readonly hasNextPage: boolean;
  readonly runWrite: WorkspaceWrite;
  readonly pending: boolean;
  readonly reportPending: boolean;
  readonly heading: RefObject<HTMLHeadingElement | null>;
  readonly onBlock: () => Promise<unknown>;
  readonly onUnblock: () => void | Promise<unknown>;
  readonly onReport: (reason: string) => Promise<void>;
  readonly onSent: () => void;
}) {
  const { t } = useTranslation();
  const { replacementButton, attachPreviousButton } = useReplacementButtonFocus();
  const row = useRef<HTMLLIElement>(null);
  const [unblockError, setUnblockError] = useState<string>();
  const showId = hasDuplicate || (entry.state === 'blocked' && hasNextPage);
  const dialogId = hasDuplicate || hasNextPage ? entry.userId : undefined;
  const actionContext = showId ? `${rowName} · ${entry.userId}` : rowName;
  const blockLabel = t('enrollment.roster.block');
  const unblockLabel = t('enrollment.roster.unblock');
  const reportLabel = t('enrollment.report.student');
  const targetDetails = [
    `${t('enrollment.roster.enrolledAt')} ${enrollmentDate}`,
    progressLabel,
    dialogId,
  ]
    .filter(Boolean)
    .join(' · ');

  async function unblock() {
    setUnblockError(undefined);
    try {
      await runWrite(entry.userId, 'unblock', name, row.current, onUnblock);
    } catch (failure) {
      setUnblockError(enrollmentErrorKey(failure));
    }
  }

  return (
    <li className="ui-list-view-row teach-workspace-row teach-roster-row" tabIndex={-1} ref={row}>
      <article className="ui-list-view-layout">
        <div className="ui-list-view-main">
          <h3>{name}</h3>
          <div className="ui-list-view-meta">
            <span
              className={
                entry.state === 'active' ? 'ui-pill ui-pill--success' : 'ui-pill ui-pill--danger'
              }
            >
              {t(`enrollment.roster.state.${entry.state}`)}
            </span>
            <span>
              {t('enrollment.roster.enrolledAt')}{' '}
              <time dateTime={entry.enrolledAt}>{enrollmentDate}</time>
            </span>
            {showId && <span>{entry.userId}</span>}
          </div>
          <ProgressBar label={progressLabel} value={entry.progressPercent} showValue={false} />
        </div>
        <div className="ui-list-view-actions">
          <ReportDialog
            triggerLabel={reportLabel}
            triggerAriaLabel={`${reportLabel} · ${actionContext}`}
            title={t('enrollment.report.participantTitle')}
            explanation={t('enrollment.report.participantExplanation')}
            target={
              <p className="report-dialog-target">
                <strong>{name}</strong>
                <span>{targetDetails}</span>
              </p>
            }
            writePending={reportPending}
            onReport={(reason, origin) =>
              runWrite(entry.userId, 'report', name, origin, () => onReport(reason))
            }
            onSent={() => {
              if (row.current?.isConnected) onSent();
            }}
          />
          {entry.state === 'active' ? (
            <ConfirmActionDialog
              trigger={
                <Button
                  ref={replacementButton}
                  variant="danger"
                  aria-label={`${blockLabel} · ${actionContext}`}
                  {...(pending ? { 'aria-disabled': true } : {})}
                >
                  {blockLabel}
                </Button>
              }
              triggerDisabled={pending}
              title={t('confirmAction.blockParticipant')}
              consequence={t('confirmAction.blockParticipantConsequence', {
                name,
                details: targetDetails,
              })}
              confirmLabel={blockLabel}
              onConfirm={(origin) => runWrite(entry.userId, 'block', name, origin, onBlock)}
              formatError={(failure) => t(`enrollment.errors.${enrollmentErrorKey(failure)}`)}
              fallbackFocus={heading}
            />
          ) : (
            <Button
              ref={attachPreviousButton}
              variant="secondary"
              aria-label={`${unblockLabel} · ${actionContext}`}
              isPending={pending}
              onPress={() => void unblock()}
            >
              {unblockLabel}
            </Button>
          )}
          {unblockError && <p role="alert">{t(`enrollment.errors.${unblockError}`)}</p>}
        </div>
      </article>
    </li>
  );
}
