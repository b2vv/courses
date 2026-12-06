import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTranscriptTime } from '../application/format-transcript-time';
import {
  clearAcceptedTranscriptSnapshot,
  maximumAcceptedTranscriptSources,
  type AcceptedTranscriptSource,
  type DetachedTranscriptSnapshot,
  type TranscriptDraftLine,
  type TranscriptSnapshot,
} from '../application/recovery';
import type {
  TranscriptDocument,
  TranscriptErrorCode,
  TranscriptSegment,
} from '../domain/transcript';
import type { TranscriptHistoryStore } from '../ports/TranscriptHistoryStore';
import { Button, ConfirmActionDialog, TextArea, TextField } from '../../../presentation/ui';
import { useTranscriptRecovery } from './use-transcript-recovery';
import type { TranscriptDraftOffer } from './transcript-draft-offer';

type DraftLine = TranscriptDraftLine;

export type TranscriptSaveErrorCode =
  | TranscriptErrorCode
  | 'track_verification_failed'
  | 'track_changed'
  | 'track_rename_failed'
  | 'duplicate_language'
  | 'replacement_cancelled'
  | 'language_cancelled';

export type TranscriptEditorActions = {
  save(
    language: string,
    expectedUpdatedAt: string | undefined,
    segments: readonly TranscriptSegment[],
    baseLanguage?: string,
  ): Promise<TranscriptSaveErrorCode | null>;
};

type TranscriptEditorProps = {
  readonly lessonId: string;
  readonly instanceId?: string;
  readonly detachedSnapshots?: readonly DetachedTranscriptSnapshot[];
  readonly mountedHistoryKeys?: readonly string[];
  readonly fixedLanguage?: boolean;
  readonly language: string;
  readonly baseLanguage?: string;
  /** Whether the server returned a saved transcript; absent means a first transcript. */
  readonly hasSavedTranscript?: boolean;
  readonly expectedUpdatedAt?: string;
  readonly segments: readonly TranscriptSegment[];
  readonly documents: readonly TranscriptDocument[];
  readonly actions: TranscriptEditorActions;
  /**
   * Where unsaved lines are kept between visits, and under which key. Required rather than
   * optional so that presentation never reaches for a store itself: the composition root decides
   * whether that is IndexedDB or the in-memory fallback.
   */
  readonly history: {
    readonly key: string;
    readonly store: TranscriptHistoryStore;
  };
  /**
   * An ASR draft the author asked to load, offered through the SAME accept/dismiss affordance
   * as crash recovery rather than applied silently: both are "text that is not yet the saved
   * transcript", and the author must not lose one kind of unsaved text to the other. Shown only
   * once `recovery.offer` is `none` — an unsaved edit already on screen outranks a draft the
   * author can ask for again.
   */
  readonly draftOffer?: TranscriptDraftOffer;
  readonly draftUpdatedAt?: string;
  /** The draft offer was accepted or dismissed: the composition root drops it so a remount (or a
   * fresh regeneration) does not resurface a handled offer. */
  readonly onDraftOfferHandled?: () => void;
};

function toDraft(segment: TranscriptSegment): DraftLine {
  return {
    id: segment.id,
    startMs: String(segment.startMs),
    endMs: String(segment.endMs),
    text: segment.text,
    documentIds: segment.documentIds,
  };
}

export function TranscriptEditor({
  lessonId,
  instanceId = '',
  detachedSnapshots = [],
  mountedHistoryKeys = [],
  fixedLanguage = false,
  language,
  baseLanguage = language,
  expectedUpdatedAt,
  segments,
  documents,
  actions,
  history,
  draftOffer,
  draftUpdatedAt: suppliedDraftUpdatedAt,
  onDraftOfferHandled,
}: TranscriptEditorProps) {
  const { t } = useTranslation();
  const [lines, setLines] = useState<readonly DraftLine[]>(() => segments.map(toDraft));
  const [currentLanguage, setCurrentLanguage] = useState(language);
  // Track identity/language is independent of a restored snapshot's token owner.
  const [editLanguage, setEditLanguage] = useState(language);
  const [draftUpdatedAt, setDraftUpdatedAt] = useState<string | undefined>(draftOffer?.updatedAt);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [handledDetached, setHandledDetached] = useState<readonly string[]>([]);
  const [refreshedDetached, setRefreshedDetached] = useState<
    ReadonlyMap<string, TranscriptSnapshot>
  >(() => new Map());
  const acceptedDetached = useRef<readonly (TranscriptSnapshot | AcceptedTranscriptSource)[]>([]);
  const ownedKeys = useRef(mountedHistoryKeys);
  useEffect(() => {
    ownedKeys.current = mountedHistoryKeys;
    acceptedDetached.current = acceptedDetached.current.filter(
      (source) => !mountedHistoryKeys.includes(source.key),
    );
  }, [mountedHistoryKeys]);
  const [failure, setFailure] = useState<TranscriptSaveErrorCode | null>(null);
  const [failedDiscard, setFailedDiscard] = useState<TranscriptSnapshot>();

  const [base, setBase] = useState(() => ({
    language: baseLanguage,
    token: expectedUpdatedAt,
    segments,
  }));
  const dirty =
    status !== 'saved' && JSON.stringify(lines) !== JSON.stringify(base.segments.map(toDraft));
  // Adjust only a clean editor when a new server base arrives. Keeping this conditional
  // avoids an effect render with old lines under a new language, and preserves dirty tokens.
  if (
    !dirty &&
    (base.language !== baseLanguage ||
      base.token !== expectedUpdatedAt ||
      base.segments !== segments)
  ) {
    setBase({ language: baseLanguage, token: expectedUpdatedAt, segments });
    setLines(segments.map(toDraft));
    setCurrentLanguage(language);
    setEditLanguage(language);
  }
  if (!dirty && editLanguage !== language) setEditLanguage(language);
  const saveLanguage = fixedLanguage ? language : currentLanguage;
  const identity = `${lessonId}${instanceId ? `-${instanceId}` : ''}`;

  const currentDraftUpdatedAt = draftUpdatedAt ?? suppliedDraftUpdatedAt;
  const baseline = useMemo(() => {
    const value = {
      language: saveLanguage,
      baseLanguage: base.language,
      expectedUpdatedAt: base.token,
      lines: base.segments.map(toDraft),
    };
    return currentDraftUpdatedAt === undefined
      ? value
      : { ...value, draftUpdatedAt: currentDraftUpdatedAt };
  }, [currentDraftUpdatedAt, saveLanguage, base]);
  // Read the ref at capture time, including unmounts before another render.
  const captureBaseline = {
    ...baseline,
    get acceptedSource() {
      return acceptedDetached.current.length === 0
        ? undefined
        : acceptedDetached.current.map(({ key, revision }) => ({ key, revision }));
    },
  };
  const recovery = useTranscriptRecovery({
    historyKey: history.key,
    store: history.store,
    baseline: captureBaseline,
  });

  const recoveryLocked =
    !recovery.isLoaded || (recovery.offer.kind !== 'none' && !recovery.keepingSnapshot);
  const readOnly = recoveryLocked || status === 'saving';
  const { captureNow, noteChange } = recovery;
  // Only author actions arm capture. Server/base updates must never flush a clean editor
  // over a still-unresolved recovery snapshot.
  const changeLines = (next: readonly DraftLine[]) => {
    setLines(next);
    noteChange(next);
  };

  // Leaving a field is the moment the author is most likely to leave the page next, so it is
  // where the snapshot is taken. The listener is attached to the DOM rather than written as a
  // JSX handler: `focusout` bubbles natively, so one listener covers every field without each of
  // them knowing about recovery, and a section is not an element that should carry a handler.
  const root = useRef<HTMLElement | null>(null);
  const [wideLines, setWideLines] = useState(false);
  useEffect(() => {
    const editor = root.current;
    if (editor === null) return;
    const documentRoot = editor.ownerDocument.documentElement;
    // A native size query here recurses during React Aria's visibility/layout check of
    // force-mounted Ukrainian panels (F1 Compose regression). Keep the same 40rem
    // breakpoint without that query; height-only feedback must not trigger another render.
    const measure = () => {
      const fontSize = Number.parseFloat(getComputedStyle(documentRoot).fontSize);
      const unit = Number.isFinite(fontSize) ? fontSize : 16;
      const next = editor.getBoundingClientRect().width >= 40 * unit;
      setWideLines((current) => (current === next ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(editor);
    // Text enlargement can change rem even if the editor's width stays the same.
    observer.observe(documentRoot);
    return () => observer.disconnect();
  }, []);
  const focusAfterRecovery = useRef<Element | null>(null);
  const firstLineText = useRef<HTMLTextAreaElement | null>(null);
  const addLine = useRef<HTMLButtonElement>(null);
  const editorFocus = useCallback(() => firstLineText.current ?? addLine.current, []);
  const recoveryFocus = useCallback(
    () =>
      root.current?.querySelector<HTMLButtonElement>(
        '.transcript-editor-recovery button, .transcript-editor-draft-offer button',
      ) ?? editorFocus(),
    [editorFocus],
  );
  useEffect(() => {
    const initiatingControl = focusAfterRecovery.current;
    if (initiatingControl === null) return;
    focusAfterRecovery.current = null;
    if (document.activeElement !== initiatingControl && document.activeElement !== document.body)
      return;
    const target = recovery.keepingSnapshot ? editorFocus() : recoveryFocus();
    target?.focus();
  });
  // Mirrored in a ref, and written from an effect rather than during render, so that the listener
  // below can stay registered once instead of being torn down and rebuilt on every keystroke.
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);
  useEffect(() => {
    const element = root.current;
    if (element === null) return undefined;
    const onFocusOut = () => {
      if (!recoveryLocked) captureNow(linesRef.current);
    };
    element.addEventListener('focusout', onFocusOut);
    return () => {
      element.removeEventListener('focusout', onFocusOut);
    };
  }, [captureNow, recoveryLocked]);

  const selectedDetached =
    recovery.isLoaded && recovery.offer.kind === 'none'
      ? detachedSnapshots.find((offer) => !handledDetached.includes(offer.snapshot.key))
      : undefined;
  const detached =
    selectedDetached === undefined
      ? undefined
      : {
          ...selectedDetached,
          snapshot:
            refreshedDetached.get(selectedDetached.snapshot.key) ?? selectedDetached.snapshot,
        };
  const offeredSnapshot =
    recovery.offer.kind === 'none' ? detached?.snapshot : recovery.offer.snapshot;
  const canKeepSnapshot =
    offeredSnapshot !== undefined && offeredSnapshot === failedDiscard && !recovery.keepingSnapshot;
  const restoreDisabled = status === 'saving' || (recovery.keepingSnapshot && dirty);
  const releaseAcceptedDetached = () => {
    const previous = acceptedDetached.current;
    acceptedDetached.current = [];
    setHandledDetached((current) =>
      current.filter((key) => !previous.some((source) => source.key === key)),
    );
  };
  const handleDetached = async (accepted: boolean) => {
    if (detached === undefined) return;
    const { snapshot } = detached;
    const { key } = snapshot;
    if (accepted) {
      releaseAcceptedDetached();
      const sources = [snapshot, ...(snapshot.acceptedSource ?? [])];
      // Keep newest restoration ownership first; overflow stays recoverable in its own key.
      acceptedDetached.current = sources
        .filter(
          (source, index) =>
            sources.findIndex(
              (other) => other.key === source.key && other.revision === source.revision,
            ) === index,
        )
        .slice(0, maximumAcceptedTranscriptSources);
    } else {
      const cleared = await history.store.clearIfVersion(key, snapshot.revision).catch((error) => {
        setFailedDiscard(snapshot);
        throw error;
      });
      if (!cleared) {
        const latest = await history.store.read(key);
        if (latest !== null) {
          setRefreshedDetached((current) => new Map(current).set(key, latest));
          return; // A newer copy was not discarded or handled: offer it again.
        }
      }
    }
    setHandledDetached((current) => [
      ...current,
      ...(accepted ? acceptedDetached.current.map((source) => source.key) : [key]),
    ]);
  };

  function restoreSnapshot(snapshot: TranscriptSnapshot) {
    setStatus('idle');
    changeLines(snapshot.lines);
    if (snapshot.language !== undefined && !fixedLanguage) setCurrentLanguage(snapshot.language);
    setDraftUpdatedAt(snapshot.draftUpdatedAt);
    setBase((current) => ({
      ...current,
      // Empty string is not a real language tag: legacy tokens have no known owner.
      language: snapshot.baseLanguage ?? '',
      token: snapshot.expectedUpdatedAt,
    }));
    if (detached === undefined) {
      releaseAcceptedDetached();
      acceptedDetached.current = snapshot.acceptedSource ?? [];
      setHandledDetached((current) => [
        ...current,
        ...acceptedDetached.current.map((source) => source.key),
      ]);
      recovery.accept();
    } else void handleDetached(true);
  }

  function loadDraft() {
    if (readOnly || draftOffer === undefined) return;
    releaseAcceptedDetached();
    changeLines(draftOffer.segments.map(toDraft));
    if (!fixedLanguage) setCurrentLanguage(draftOffer.language);
    setDraftUpdatedAt(draftOffer.updatedAt);
    setStatus('idle');
    onDraftOfferHandled?.();
  }

  const recoveryLabel =
    recovery.offer.kind === 'offer-stale'
      ? 'administration.transcriptEditor.recovery.staleHeading'
      : 'administration.transcriptEditor.recovery.heading';

  // Times stay TEXT while editing. Parsing for the readout must never replace the raw buffer:
  // coercing a half-typed time into a real value can reorder lines under the author's cursor.
  const update = (index: number, change: Partial<DraftLine>) => {
    if (readOnly) return;
    setStatus('idle');
    changeLines(
      lines.map((line, position) => (position === index ? { ...line, ...change } : line)),
    );
  };

  const parsed = (): readonly TranscriptSegment[] | null => {
    const result: TranscriptSegment[] = [];
    for (const line of lines) {
      const startMs = Number(line.startMs);
      const endMs = Number(line.endMs);
      if (!Number.isInteger(startMs) || !Number.isInteger(endMs)) return null;
      result.push({
        id: crypto.randomUUID(),
        startMs,
        endMs,
        text: line.text,
        documentIds: line.documentIds,
      });
    }
    return result;
  };

  return (
    <section
      ref={root}
      className="transcript-editor"
      data-wide-lines={wideLines || undefined}
      aria-labelledby={`transcript-editor-${identity}`}
    >
      <h4 id={`transcript-editor-${identity}`}>{t('administration.transcriptEditor.heading')}</h4>

      {instanceId.startsWith('track:') && fixedLanguage && dirty && editLanguage !== language && (
        <p>{t('administration.transcriptEditor.languageChanged', { language })}</p>
      )}

      {offeredSnapshot === undefined ? null : (
        // Deliberately NOT an `output`, whose implicit role is `status`: this section already owns
        // one for "transcript saved", and a second would make both ambiguous to a screen reader
        // and to any test that asks the page for its status.
        <div
          className="transcript-editor-recovery"
          aria-labelledby={`transcript-recovery-${identity}`}
        >
          <h5 id={`transcript-recovery-${identity}`}>
            {detached === undefined
              ? t(recoveryLabel)
              : t(
                  `administration.transcriptEditor.recovery.${detached.legacy ? 'legacy' : 'detached'}${offeredSnapshot.language ? 'Language' : 'Unknown'}`,
                  { language: offeredSnapshot.language },
                )}
          </h5>
          <p>
            {t(
              recovery.keepingSnapshot
                ? 'administration.transcriptEditor.recovery.keptDescription'
                : recovery.offer.kind === 'offer-stale'
                  ? 'administration.transcriptEditor.recovery.staleDescription'
                  : 'administration.transcriptEditor.recovery.description',
            )}
          </p>
          {detached !== undefined && dirty ? (
            <ConfirmActionDialog
              key={JSON.stringify(['restore', offeredSnapshot.key, offeredSnapshot.revision])}
              trigger={
                <Button type="button" aria-disabled={restoreDisabled}>
                  {t('administration.transcriptEditor.recovery.restore')}
                </Button>
              }
              triggerDisabled={restoreDisabled}
              confirmDisabled={restoreDisabled}
              title={t('confirmAction.restoreTranscriptSnapshot')}
              consequence={t('confirmAction.restoreTranscriptSnapshotConsequence')}
              confirmLabel={t('administration.transcriptEditor.recovery.restore')}
              onConfirm={async () => restoreSnapshot(offeredSnapshot)}
              fallbackFocus={recoveryFocus}
            />
          ) : (
            <Button
              type="button"
              aria-disabled={restoreDisabled}
              onPress={(event) => {
                if (restoreDisabled) return;
                focusAfterRecovery.current = event.target;
                restoreSnapshot(offeredSnapshot);
              }}
            >
              {t('administration.transcriptEditor.recovery.restore')}
            </Button>
          )}
          <ConfirmActionDialog
            key={JSON.stringify([offeredSnapshot.key, offeredSnapshot.revision])}
            trigger={
              <Button type="button" variant="secondary" aria-disabled={status === 'saving'}>
                {t('administration.transcriptEditor.recovery.discard')}
              </Button>
            }
            triggerDisabled={status === 'saving'}
            confirmDisabled={status === 'saving'}
            title={t('confirmAction.discardTranscriptSnapshot')}
            consequence={t('confirmAction.discardTranscriptSnapshotConsequence')}
            confirmLabel={t('administration.transcriptEditor.recovery.discard')}
            formatError={() =>
              t(
                detached === undefined && !recovery.keepingSnapshot
                  ? 'confirmAction.discardOwnTranscriptSnapshotFailure'
                  : 'confirmAction.discardTranscriptSnapshotFailure',
              )
            }
            onConfirm={async () => {
              if (detached === undefined) {
                try {
                  await recovery.dismiss();
                } catch (error) {
                  setFailedDiscard(offeredSnapshot);
                  throw error;
                }
                releaseAcceptedDetached();
              } else await handleDetached(false);
            }}
            fallbackFocus={recoveryFocus}
          />
          {canKeepSnapshot && (
            <Button
              type="button"
              variant="secondary"
              onPress={(event) => {
                focusAfterRecovery.current = event.target;
                if (detached === undefined) recovery.keep();
                else setHandledDetached((current) => [...current, detached.snapshot.key]);
              }}
            >
              {t('administration.transcriptEditor.recovery.keepAndEdit')}
            </Button>
          )}
        </div>
      )}

      {offeredSnapshot === undefined && draftOffer !== undefined && (
        <div
          className="transcript-editor-draft-offer"
          aria-labelledby={`transcript-draft-offer-${identity}`}
        >
          <h5 id={`transcript-draft-offer-${identity}`}>
            {t('administration.transcriptEditor.draftOffer.heading')}
          </h5>
          <p>{t('administration.transcriptEditor.draftOffer.description')}</p>
          {lines.length > 0 ? (
            <ConfirmActionDialog
              trigger={
                <Button type="button" aria-disabled={readOnly}>
                  {t('administration.transcriptEditor.draftOffer.load')}
                </Button>
              }
              triggerDisabled={readOnly}
              confirmDisabled={readOnly}
              title={t('confirmAction.loadTranscriptDraft')}
              consequence={t('confirmAction.loadTranscriptDraftConsequence')}
              confirmLabel={t('administration.transcriptEditor.draftOffer.load')}
              onConfirm={async () => loadDraft()}
              fallbackFocus={editorFocus}
            />
          ) : (
            <Button
              type="button"
              aria-disabled={readOnly}
              onPress={(event) => {
                if (readOnly) return;
                focusAfterRecovery.current = event.target;
                loadDraft();
              }}
            >
              {t('administration.transcriptEditor.draftOffer.load')}
            </Button>
          )}
          <Button type="button" variant="secondary" onPress={() => onDraftOfferHandled?.()}>
            {t('administration.transcriptEditor.draftOffer.dismiss')}
          </Button>
        </div>
      )}

      {recoveryLocked && (
        <p id={`transcript-recovery-lock-${identity}`}>
          {t(
            canKeepSnapshot
              ? 'administration.transcriptEditor.recovery.resolveOrKeep'
              : 'administration.transcriptEditor.recovery.resolveFirst',
          )}
        </p>
      )}

      {lines.length === 0 ? <p>{t('administration.transcriptEditor.empty')}</p> : null}

      <ol className="transcript-editor-lines">
        {lines.map((line, index) => (
          <li key={line.id}>
            <div className="transcript-editor-time transcript-editor-time--start">
              <TextField
                isReadOnly={readOnly}
                {...(recoveryLocked
                  ? { 'aria-describedby': `transcript-recovery-lock-${identity}` }
                  : {})}
                label={t('administration.transcriptEditor.start', { line: index + 1 })}
                value={line.startMs}
                description={
                  line.startMs.trim() === ''
                    ? ''
                    : (formatTranscriptTime(Number(line.startMs)) ?? '')
                }
                onChange={(value) => update(index, { startMs: value })}
              />
            </div>
            <div className="transcript-editor-time transcript-editor-time--end">
              <TextField
                isReadOnly={readOnly}
                {...(recoveryLocked
                  ? { 'aria-describedby': `transcript-recovery-lock-${identity}` }
                  : {})}
                label={t('administration.transcriptEditor.end', { line: index + 1 })}
                value={line.endMs}
                description={
                  line.endMs.trim() === '' ? '' : (formatTranscriptTime(Number(line.endMs)) ?? '')
                }
                onChange={(value) => update(index, { endMs: value })}
              />
            </div>
            <div className="transcript-editor-text">
              <TextArea
                {...(index === 0 ? { ref: firstLineText } : {})}
                isReadOnly={readOnly}
                {...(recoveryLocked
                  ? { 'aria-describedby': `transcript-recovery-lock-${identity}` }
                  : {})}
                label={t('administration.transcriptEditor.text', { line: index + 1 })}
                value={line.text}
                onChange={(value) => update(index, { text: value })}
              />
            </div>
            {documents.length > 0 && (
              <fieldset>
                <legend>
                  {t('administration.transcriptEditor.documents', { line: index + 1 })}
                </legend>
                {documents.map((document) => (
                  <label key={document.id}>
                    <input
                      type="checkbox"
                      aria-disabled={readOnly}
                      checked={line.documentIds.includes(document.id)}
                      onChange={(event) =>
                        update(index, {
                          documentIds: event.target.checked
                            ? [...line.documentIds, document.id]
                            : line.documentIds.filter((id) => id !== document.id),
                        })
                      }
                    />
                    {document.label}
                  </label>
                ))}
              </fieldset>
            )}
            <ConfirmActionDialog
              trigger={
                <Button
                  type="button"
                  variant="secondary"
                  className="transcript-editor-remove"
                  aria-label={t('administration.transcriptEditor.remove', { line: index + 1 })}
                  aria-disabled={readOnly}
                >
                  <svg
                    aria-hidden="true"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
                  </svg>
                </Button>
              }
              triggerDisabled={readOnly}
              confirmDisabled={readOnly}
              title={t('confirmAction.removeTranscriptLine', { line: index + 1 })}
              consequence={t('confirmAction.removeTranscriptLineConsequence')}
              confirmLabel={t('confirmAction.delete')}
              onConfirm={async () => {
                setStatus('idle');
                changeLines(lines.filter((entry) => entry.id !== line.id));
              }}
              fallbackFocus={addLine}
            />
          </li>
        ))}
      </ol>

      <Button
        type="button"
        ref={addLine}
        variant="secondary"
        aria-disabled={readOnly}
        onPress={() => {
          if (readOnly) return;
          setStatus('idle');
          changeLines([
            ...lines,
            {
              id: crypto.randomUUID(),
              startMs: String(lines.at(-1)?.endMs ?? '0'),
              endMs: String(Number(lines.at(-1)?.endMs ?? '0') + 1000),
              text: '',
              documentIds: [],
            },
          ]);
        }}
      >
        {t('administration.transcriptEditor.add')}
      </Button>

      <Button
        type="button"
        aria-disabled={readOnly}
        onPress={async () => {
          if (readOnly) return;
          const segmentsToSave = parsed();
          if (segmentsToSave === null) {
            setFailure('invalid_request');
            return;
          }
          recovery.setCapturing(false);
          setStatus('saving');
          setFailure(null);
          let error: TranscriptSaveErrorCode | null;
          try {
            error = await actions.save(saveLanguage, base.token, segmentsToSave, base.language);
          } catch {
            error = 'unavailable';
          }
          recovery.setCapturing(true);
          setStatus(error === null ? 'saved' : 'idle');
          setFailure(error);
          // Only a save the server accepted drops the local copy. A reload must never do it:
          // that is the one case the copy exists for.
          if (error === null) {
            setEditLanguage(saveLanguage);
            recovery.finalize();
            for (const accepted of acceptedDetached.current)
              void clearAcceptedTranscriptSnapshot(history.store, accepted, () =>
                ownedKeys.current.includes(accepted.key),
              );
            acceptedDetached.current = [];
          }
        }}
      >
        {t('administration.transcriptEditor.save')}
      </Button>

      {failure === null ? null : (
        <output className="transcript-editor-error">
          {t(`administration.transcriptEditor.errors.${failure}`, {
            defaultValue: t('administration.transcriptEditor.errors.unavailable'),
          })}
        </output>
      )}
      {status === 'saved' && failure === null ? (
        <output>{t('administration.transcriptEditor.saved')}</output>
      ) : null}
    </section>
  );
}
