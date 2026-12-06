import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DraftErrorCode, DraftSegment, LessonDraft } from '../domain/draft';
import { draftLoadable } from '../domain/draft';
import { Button, ConfirmActionDialog, ProgressBar } from '../../../presentation/ui';

export type LessonDraftFieldActions = {
  regenerate(lessonId: string, trackId: string): Promise<DraftErrorCode | null>;
};

export type CourseEditorDrafts = {
  readonly useLessonDraft: (
    lessonId: string,
    trackId?: string,
  ) => {
    readonly data: LessonDraft | undefined;
    readonly isLoading: boolean;
  };
  readonly actions: LessonDraftFieldActions;
};

type LessonDraftFieldProps = CourseEditorDrafts & {
  readonly lessonId: string;
  readonly instanceId?: string;
  readonly track?: {
    readonly trackId: string;
    readonly language: string;
    readonly multilingual: boolean;
  };
  readonly onLoadDraft?: (
    segments: readonly DraftSegment[],
    language: string,
    updatedAt: string | undefined,
  ) => void;
  readonly onDraftInvalidated?: () => void;
  readonly onDraftTokenChange?: (updatedAt: string | undefined) => void;
};

function stateMessage(
  draft: LessonDraft,
  t: ReturnType<typeof useTranslation>['t'],
): string | null {
  if (draft.state === null) return null;
  if (draft.state === 'failed' && draft.failure !== null)
    return t('administration.asr.failureNamed', { reason: draft.failure });
  return t(`administration.asr.state.${draft.state}`);
}

function errorMessage(code: DraftErrorCode, t: ReturnType<typeof useTranslation>['t']): string {
  switch (code) {
    case 'authentication_required':
      return t('administration.asr.error.authenticationRequired');
    case 'origin_forbidden':
      return t('administration.asr.error.originForbidden');
    case 'course_forbidden':
      return t('administration.asr.error.forbidden');
    case 'lesson_not_found':
    case 'asset_not_found':
    case 'track_not_found':
      return t('administration.asr.error.notFound');
    case 'already_running':
      return t('administration.asr.error.alreadyRunning');
    case 'invalid_request':
      return t('administration.asr.error.invalidRequest');
    case 'request_cancelled':
      return t('administration.asr.error.requestCancelled');
    case 'request_timeout':
    case 'dependency_unavailable':
    case 'invalid_response':
      return t('administration.asr.error.unavailable');
  }
}

export function LessonDraftField({
  lessonId,
  instanceId = '',
  track,
  useLessonDraft,
  actions,
  onLoadDraft,
  onDraftTokenChange,
  onDraftInvalidated,
}: LessonDraftFieldProps) {
  const { t } = useTranslation();
  const { data: draft, isLoading } = useLessonDraft(lessonId, track?.trackId);
  const heading = useRef<HTMLHeadingElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<DraftErrorCode>();

  const loadable =
    draft !== undefined && (track === undefined ? !draft.stale : draftLoadable(draft, track));
  useEffect(() => {
    if (draft !== undefined && !loadable) onDraftInvalidated?.();
  }, [draft, loadable, onDraftInvalidated]);

  useEffect(() => {
    onDraftTokenChange?.(draft?.updatedAt ?? undefined);
  }, [draft?.updatedAt, onDraftTokenChange]);

  const trackId = track?.trackId ?? draft?.trackId;

  async function generate(trigger: Element) {
    if (trackId == null) return;
    setIsBusy(true);
    setActionError(undefined);
    try {
      const code = await actions.regenerate(lessonId, trackId);
      if (code !== null) setActionError(code);
    } catch {
      setActionError('dependency_unavailable');
    } finally {
      setIsBusy(false);
      requestAnimationFrame(() => {
        if (!trigger.isConnected && document.activeElement === document.body)
          heading.current?.focus();
      });
    }
  }

  if (isLoading) return null;

  const isRunning = draft?.state === 'running' || draft?.state === 'pending';
  const identity = `${lessonId}${instanceId ? `-${instanceId}` : ''}`;
  const isReady = draft?.state === 'ready';
  const hasDraft = draft?.state !== null && draft?.state !== undefined;
  const message = draft !== undefined ? stateMessage(draft, t) : null;

  return (
    <section
      className="admin-draft-field"
      aria-busy={isBusy || isRunning}
      aria-labelledby={`lesson-draft-${identity}`}
    >
      <h4 id={`lesson-draft-${identity}`} ref={heading} tabIndex={-1}>
        {t('administration.asr.title')}
      </h4>
      {actionError !== undefined && (
        <p className="admin-draft-error" role="alert">
          {errorMessage(actionError, t)}
        </p>
      )}
      {hasDraft && message !== null && (
        <output className="admin-draft-state" data-draft-state={draft.state}>
          {message}
        </output>
      )}
      {isRunning && <ProgressBar label={t('administration.asr.recognizing')} isIndeterminate />}
      {draft !== undefined && !loadable && (
        <p className="admin-draft-stale">{t('administration.asr.trackMismatch')}</p>
      )}
      {isReady && loadable && draft.segments.length > 0 && onLoadDraft !== undefined && (
        <Button
          type="button"
          variant="secondary"
          onPress={() =>
            onLoadDraft(draft.segments, draft.language ?? 'uk', draft.updatedAt ?? undefined)
          }
        >
          {t('administration.asr.loadDraft')}
        </Button>
      )}
      <div className="admin-draft-regenerate">
        <ConfirmActionDialog
          trigger={
            !isRunning && hasDraft ? (
              <Button type="button" variant="secondary" isDisabled={trackId == null}>
                {t('administration.asr.regenerate')}
              </Button>
            ) : null
          }
          confirmDisabled={isRunning || trackId == null}
          title={t('confirmAction.regenerateTranscriptDraft')}
          consequence={t('confirmAction.regenerateTranscriptDraftConsequence')}
          confirmLabel={t('administration.asr.regenerate')}
          onConfirm={async () => {
            if (trackId == null) return;
            setActionError(undefined);
            const code = await actions
              .regenerate(lessonId, trackId)
              .catch(() => 'dependency_unavailable' as const);
            if (code !== null) throw new Error(errorMessage(code, t));
          }}
          formatError={(error) =>
            error instanceof Error ? error.message : t('confirmAction.failure')
          }
          fallbackFocus={heading}
        />
        {!isRunning && !hasDraft && (
          <Button
            type="button"
            variant="secondary"
            isPending={isBusy}
            isDisabled={trackId == null}
            onPress={(event) => void generate(event.target)}
          >
            {t('administration.asr.generate')}
          </Button>
        )}
      </div>
    </section>
  );
}
