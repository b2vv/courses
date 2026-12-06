import { useCallback, useEffect, useRef, useState } from 'react';
import { forgetDismissal, wasDismissed } from '../../../adapters/storage/recovery-dismissal';
import {
  captureDirective,
  recoveryOffer,
  type RecoveryOffer,
  type TranscriptBaseline,
  type TranscriptDraftLine,
} from '../application/recovery';
import type { TranscriptHistoryStore } from '../ports/TranscriptHistoryStore';

/**
 * Idle delay before an unprompted capture, matching the interval the mechanism this is modelled
 * on has been running with. Capturing per keystroke was never the design: it would write
 * thousands of times per lesson to save the same text.
 */
export const idleCaptureMs = 90_000;

export type TranscriptRecovery = {
  readonly offer: RecoveryOffer;
  readonly isLoaded: boolean;
  readonly keepingSnapshot: boolean;
  /** Restart the idle timer. Called on every edit; writes nothing by itself. */
  readonly noteChange: (lines: readonly TranscriptDraftLine[]) => void;
  /** Capture now, because the author left a field. */
  readonly captureNow: (lines: readonly TranscriptDraftLine[]) => void;
  /** Close the prompt for this mount, after the snapshot has been applied. */
  readonly accept: () => void;
  /** Allow editing and keep the offer until the next successful capture. */
  readonly keep: () => void;
  /** Retire the offered revision, or refresh the offer when storage has a newer copy. */
  readonly dismiss: () => Promise<void>;
  /** Only after a save the server accepted: drop the local copy and the dismissal with it. */
  readonly finalize: () => void;
  /** Flush pending author edits, then suspend capture during a save/dialog. */
  readonly setCapturing: (enabled: boolean) => void;
};

export type TranscriptRecoveryOptions = {
  readonly historyKey: string;
  readonly store: TranscriptHistoryStore;
  readonly baseline: TranscriptBaseline;
};

/**
 * The editor holds its lines in component state, so today a reload loses them without a word.
 * This keeps a best-effort local copy and OFFERS it back - it never restores on its own, because
 * the store it reads may have been evicted, and because restoring silently over text the author
 * deliberately cleared would be worse than losing it.
 *
 * Background storage failures never interrupt editing or a server save. Explicit discard reports
 * storage failures to the caller so the author can retry.
 */
export function useTranscriptRecovery(options: TranscriptRecoveryOptions): TranscriptRecovery {
  const { historyKey, store, baseline } = options;

  const [offer, setOffer] = useState<RecoveryOffer>({ kind: 'none' });
  const [keepingSnapshot, setKeepingSnapshot] = useState(false);
  const [loaded, setLoaded] = useState<{
    historyKey: string;
    store: TranscriptHistoryStore;
  } | null>(null);
  const isLoaded = loaded?.historyKey === historyKey && loaded.store === store;
  const hasRead = useRef(false);
  // Ownership is scoped to this key/store visit, never inferred from a later storage read.
  const ownership = useRef<{
    historyKey: string;
    store: TranscriptHistoryStore;
    seen?: { revision: string; ready: Promise<void> };
    written?: { revision: string; ready: Promise<void> };
  }>({ historyKey, store });
  const pendingLines = useRef<readonly TranscriptDraftLine[]>([]);
  const capturing = useRef(true);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Props are read through a ref so that the capture callbacks stay stable: a callback that
  // changed on every keystroke would restart the idle timer on every keystroke, and the idle
  // capture would then never fire while the author was typing steadily.
  //
  // The ref is filled from an effect rather than during render. Effects run before any event the
  // author can trigger, so every capture still sees the current props - and a ref written during
  // render is a value React is free to discard.
  const latest = useRef({ historyKey, store, baseline, offer, keepingSnapshot });
  useEffect(() => {
    latest.current = { historyKey, store, baseline, offer, keepingSnapshot };
  }, [historyKey, store, baseline, offer, keepingSnapshot]);

  useEffect(() => {
    // Read only after mount. IndexedDB does not exist during SSR, and the read is asynchronous,
    // so there is nothing for the first render to show anyway.
    let cancelled = false;
    hasRead.current = false;
    const owner = { historyKey, store };
    ownership.current = owner;
    void (async () => {
      try {
        const stored = await store.read(historyKey);
        if (cancelled) return;
        if (stored !== null)
          ownership.current.seen = { revision: stored.revision, ready: Promise.resolve() };
        const next = recoveryOffer(stored, latest.current.baseline, wasDismissed(historyKey));
        setOffer(next);
      } catch {
        // No local copy is a normal outcome, not an error worth showing.
        if (!cancelled) {
          setOffer({ kind: 'none' });
        }
      } finally {
        if (!cancelled) {
          hasRead.current = true;
          setKeepingSnapshot(false);
          setLoaded({ historyKey, store });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [historyKey, store]);

  const retire = useCallback(
    async (
      owner: typeof ownership.current,
      version: typeof ownership.current.seen,
      refresh: boolean,
    ) => {
      if (version === undefined) return;
      try {
        // A write may still be completing when blur/Save asks to retire it.
        await version.ready;
        if (await owner.store.clearIfVersion(owner.historyKey, version.revision)) return;
        if (!refresh) return; // Save leaves a newer foreign capture for the next visit.
        const stored = await owner.store.read(owner.historyKey);
        if (ownership.current !== owner) return;
        if (stored !== null) {
          owner.seen = { revision: stored.revision, ready: Promise.resolve() };
          forgetDismissal(owner.historyKey);
        }
        setOffer(recoveryOffer(stored, latest.current.baseline, false));
      } catch {
        // Refused storage never prevents editing or a successful server Save.
      }
    },
    [],
  );

  const accept = useCallback(() => {
    setKeepingSnapshot(false);
    setOffer({ kind: 'none' });
  }, []);

  const capture = useCallback(
    (lines: readonly TranscriptDraftLine[]) => {
      const current = latest.current;
      if (!capturing.current) return;
      const owner = ownership.current;
      if (owner.historyKey !== current.historyKey || owner.store !== current.store) return;
      const directive = captureDirective(lines, current.baseline);
      if (directive.kind === 'clear') {
        if (hasRead.current && (!current.keepingSnapshot || owner.seen === owner.written))
          void retire(owner, owner.seen, true);
        return;
      }
      try {
        const capturedAt = Date.now();
        const revision = crypto.randomUUID();
        const ready = current.store.write({
          key: current.historyKey,
          capturedAt,
          revision,
          ...(current.baseline.language === undefined
            ? {}
            : { language: current.baseline.language }),
          ...(current.baseline.baseLanguage === undefined
            ? {}
            : { baseLanguage: current.baseline.baseLanguage }),
          expectedUpdatedAt: current.baseline.expectedUpdatedAt,
          ...(current.baseline.draftUpdatedAt === undefined
            ? {}
            : { draftUpdatedAt: current.baseline.draftUpdatedAt }),
          ...(current.baseline.acceptedSource === undefined
            ? {}
            : { acceptedSource: current.baseline.acceptedSource }),
          lines,
        });
        owner.seen = owner.written = { revision, ready };
        void ready
          .then(() => {
            forgetDismissal(current.historyKey);
            if (
              current.keepingSnapshot &&
              ownership.current === owner &&
              latest.current.offer === current.offer
            )
              accept();
          })
          .catch(() => {
            // Best-effort capture: a refused/full store must never interrupt typing.
          });
      } catch {
        // A store may also refuse synchronously; capture remains best-effort.
      }
    },
    [accept, retire],
  );

  useEffect(
    () => () => {
      if (idleTimer.current === null) return;
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
      capture(pendingLines.current);
    },
    [capture],
  );

  const captureNow = useCallback(
    (lines: readonly TranscriptDraftLine[]) => {
      if (idleTimer.current !== null) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      capture(lines);
    },
    [capture],
  );

  const noteChange = useCallback(
    (lines: readonly TranscriptDraftLine[]) => {
      if (idleTimer.current !== null) clearTimeout(idleTimer.current);
      idleTimer.current = null;
      if (!capturing.current) return;
      pendingLines.current = lines;
      idleTimer.current = setTimeout(() => {
        idleTimer.current = null;
        capture(lines);
      }, idleCaptureMs);
    },
    [capture],
  );

  const keep = useCallback(() => {
    setKeepingSnapshot(true);
  }, []);

  const dismiss = useCallback(async () => {
    if (offer.kind === 'none') return;
    const owner = ownership.current;
    const cleared = await owner.store.clearIfVersion(owner.historyKey, offer.snapshot.revision);
    const stored = cleared ? null : await owner.store.read(owner.historyKey);
    if (ownership.current !== owner) return;
    forgetDismissal(owner.historyKey);
    if (stored === null) delete owner.seen;
    else owner.seen = { revision: stored.revision, ready: Promise.resolve() };
    const next = recoveryOffer(stored, latest.current.baseline, false);
    if (next.kind === 'none') setKeepingSnapshot(false);
    setOffer(next);
  }, [offer]);

  const finalize = useCallback(() => {
    if (!hasRead.current) return;
    const current = latest.current;
    if (idleTimer.current !== null) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
    forgetDismissal(current.historyKey);
    accept();
    const owner = ownership.current;
    void retire(owner, owner.written, false);
  }, [accept, retire]);

  const setCapturing = useCallback(
    (enabled: boolean) => {
      if (!enabled && idleTimer.current !== null) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
        capture(pendingLines.current);
      }
      capturing.current = enabled;
    },
    [capture],
  );

  return {
    offer: isLoaded ? offer : { kind: 'none' },
    isLoaded,
    keepingSnapshot: isLoaded && keepingSnapshot,
    noteChange,
    captureNow,
    accept,
    keep,
    dismiss,
    finalize,
    setCapturing,
  };
}
