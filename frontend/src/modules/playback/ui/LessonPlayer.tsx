import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import {
  heartbeatFailureDirective,
  initialHeartbeatBackoffMs,
  mediaFailureDirective,
  mintFailureDirective,
  nextHeartbeatDelayMs,
  type PlaybackReloadMode,
} from '../application/recovery';
import type {
  LearningLesson,
  PlaybackHeartbeat,
  PlaybackHeartbeatReason,
  PlaybackResult,
  PlaybackSession,
} from '../domain/playback';
import type {
  CaptionSelection,
  CreatePlaybackMedia,
  PlaybackAudioTrack,
  PlaybackMedia,
  PlaybackMediaError,
  PlaybackQuality,
} from '../ports/PlaybackMedia';
import { Button, EmptyState, ErrorState } from '../../../presentation/ui';
import {
  readPreferences,
  writePreferences,
  type PlayerPreferences,
} from '../application/preferences';
import { PlayerSettingsMenu } from './PlayerSettingsMenu';
import { exactAudioTrackIndex, predictedAudioLanguage } from '../application/audio-language';
import type { CaptionSelectionEvent } from '../application/caption-state';

export type LessonPlayerActions = {
  play(): Promise<PlaybackResult<PlaybackSession>>;
  heartbeat(heartbeat: PlaybackHeartbeat): Promise<PlaybackResult<void>>;
  refresh(): Promise<void>;
};

type LessonPlayerProps = {
  readonly mount: symbol;
  readonly lesson: LearningLesson;
  readonly actions: LessonPlayerActions;
  readonly createMedia: CreatePlaybackMedia;
  /** Selection identity belongs to this mount and its monotonically increasing load generation. */
  readonly onCaptionSelection?: (event: CaptionSelectionEvent) => void;
  /** WebVTT is supplied only for a matching, confirmed transcript after load. */
  readonly captions?: string;
  readonly captionsLanguage?: string;
  readonly captionsNoneForTrack?: boolean;
  /** `seek` is available once the active media load has reported a positive finite duration. */
  readonly onPlaybackChannel?: (channel: {
    readonly positionMs: number;
    readonly seek: ((positionMs: number) => void) | null;
  }) => void;
  /**
   * The next lesson to offer at the end, or absent/null when there is none to advance to. The route
   * passes it only when the neighbour is actually playable (owned and ready) — an "Up Next" into a
   * paywall or a still-processing video is worse than no card. `onPlayNext` navigates there.
   */
  readonly nextLesson?: { readonly id: string; readonly title: string } | null;
  readonly onPlayNext?: () => void;
};

type PlayerFailure = 'denied' | 'taken-over' | 'unavailable' | null;

function finiteTime(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

// mm:ss, or h:mm:ss past an hour. Floor, never negative: a scrubber one frame past the end must
// not read 60:00 because duration rounded up.
function clockTime(value: number): string {
  const total = Math.max(0, Math.floor(value));
  const seconds = total % 60;
  const minutes = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);
  const mm = hours > 0 ? String(minutes).padStart(2, '0') : String(minutes);
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

// Big players jump 10s (YouTube J/L, Apple TV edge-click, Hulu instant-replay); the arrow keys keep
// the fine ±5s. Controls fade after this idle while playing, like all three.
const SKIP_SECONDS = 10;
const IDLE_MS = 2500;
// The "Up Next" countdown before autoplay advances, like YouTube's end-card ticker.
const AUTOPLAY_SECONDS = 5;

// Step to the neighbouring offered rate (YouTube's shift+,/.), never outside the set the menu shows:
// a speed no control lists is a speed the student cannot undo.
function steppedRate(current: number, direction: 1 | -1): number {
  const index = PLAYBACK_RATES.indexOf(current as (typeof PLAYBACK_RATES)[number]);
  const base = index === -1 ? PLAYBACK_RATES.indexOf(1) : index;
  const next = Math.min(PLAYBACK_RATES.length - 1, Math.max(0, base + direction));
  return PLAYBACK_RATES[next] ?? 1;
}

/**
 * Menu options for the audio tracks: the manifest NAME, or the language when it is empty. When any
 * two names collide, every option carries its language, which is unique per asset, so no two
 * options can read the same. Labels are React text, never markup.
 */
function audioTrackOptions(tracks: readonly PlaybackAudioTrack[]) {
  const named = tracks.map((track) => ({
    id: track.language,
    label: track.label.trim() === '' ? track.language : track.label,
  }));
  if (new Set(named.map((option) => option.label)).size === named.length) return named;
  return named.map((option) => ({ id: option.id, label: `${option.label} (${option.id})` }));
}

export function LessonPlayer({
  mount,
  lesson,
  actions,
  createMedia,
  captions,
  captionsLanguage,
  captionsNoneForTrack = false,
  onPlaybackChannel,
  onCaptionSelection,
  nextLesson,
  onPlayNext,
}: LessonPlayerProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLTrackElement>(null);
  const [captionSelection, setCaptionSelection] = useState<CaptionSelection>({ state: 'pending' });
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const attachVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    setVideoElement(video);
  }, []);
  const mediaRef = useRef<PlaybackMedia | undefined>(undefined);
  const generationRef = useRef(0);
  // Null between loads (including recovery delays), zero while waiting for duration.
  const loadDurationRef = useRef<number | null>(null);
  const [duration, setDuration] = useState(0);
  const closeSeekChannel = useCallback(() => {
    loadDurationRef.current = null;
    setDuration(0);
  }, []);
  const reportDuration = useCallback((video: HTMLVideoElement) => {
    if (loadDurationRef.current === null || videoRef.current !== video) return;
    const knownDuration = finiteTime(video.duration);
    if (knownDuration === 0) return;
    loadDurationRef.current = knownDuration;
    setDuration(knownDuration);
  }, []);
  const captionSelectionRef = useRef(onCaptionSelection);
  useEffect(() => {
    captionSelectionRef.current = onCaptionSelection;
  }, [onCaptionSelection]);
  const loadMedia = useCallback((source: string) => {
    const media = mediaRef.current;
    if (media === undefined) return;
    generationRef.current += 1;
    loadDurationRef.current = 0;
    setDuration(0);
    media.load(source);
  }, []);
  const sessionRef = useRef<PlaybackSession | undefined>(undefined);
  const clientSeqRef = useRef(lesson.clientSeq + 1);
  // A finished lesson reopens from the beginning (A25). The saved position stays in
  // `lesson_progress` - it is what marked the lesson complete - but resuming two seconds from
  // the end would hand the student a video that ends before it starts.
  const resumeFrom = lesson.completed ? 0 : lesson.position;
  const pendingTimeRef = useRef(resumeFrom);
  const reloadModeRef = useRef<PlaybackReloadMode>('initial');
  const mintRef = useRef<Promise<void> | undefined>(undefined);
  const heartbeatTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mediaRetryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mintRetryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mintRetryResolveRef = useRef<(() => void) | undefined>(undefined);
  const heartbeatQueueRef = useRef<Promise<'continue' | 'stop'>>(Promise.resolve('continue'));
  const heartbeatStoppedRef = useRef(false);
  const heartbeatBackoffRef = useRef(initialHeartbeatBackoffMs);
  const mintRetriesRef = useRef(0);
  const mediaRetriesRef = useRef(0);
  const positionRef = useRef(resumeFrom);
  const [mediaKind, setMediaKind] = useState<'hls' | 'native'>('native');
  const [qualities, setQualities] = useState<readonly PlaybackQuality[]>([]);
  const [failure, setFailure] = useState<PlayerFailure>(null);
  const [starting, setStarting] = useState(false);
  const [playing, setPlaying] = useState(false);
  // Raised immediately before a pause we cause ourselves, and read by the pause listener. The
  // listener must run for every pause - that is the point: the state follows the element, so a
  // pause from the browser's media hub also stops renewing ownership. But the exit write belongs
  // to whoever initiated it, with its own reason; without this flag the visibility handler would
  // record `hide` and `pause` about one event, and teardown would record a pause while shutting
  // down.
  //
  // Only raised when the element is actually playing. `pause()` on already-paused media fires
  // nothing, the flag would stay up, and the next genuine external pause would be swallowed.
  const selfPausedRef = useRef(false);
  const pauseSelf = useCallback(() => {
    const video = videoRef.current;
    if (video === null || video.paused) return;
    selfPausedRef.current = true;
    video.pause();
  }, []);
  const [position, setPosition] = useState(resumeFrom);
  const [restartAt, setRestartAt] = useState<number | null>(null);
  // Chrome state that mirrors the element, so the controls render the element's truth even when it
  // is changed from elsewhere (a media key, the browser's own fullscreen/PiP affordance).
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // Volume, mute and speed are remembered across lessons (localStorage, guarded). Read once, lazily,
  // so SSR and a blocked store both fall back to the defaults instead of throwing.
  const [initialPrefs] = useState<PlayerPreferences>(readPreferences);
  const [muted, setMuted] = useState(initialPrefs.muted);
  const [volume, setVolume] = useState(initialPrefs.volume);
  const [rate, setRate] = useState(initialPrefs.rate);
  // Captions follow a remembered on/off, applied to the <track> below; the selected quality is held
  // here so the gear menu can show the current choice (the native HLS auto/level switch is one-way).
  const [captionsOn, setCaptionsOn] = useState(initialPrefs.captionsOn);
  const [autoplayNext, setAutoplayNext] = useState(initialPrefs.autoplayNext);
  const [qualityKey, setQualityKey] = useState('auto');
  // Multi-audio S7: the manifest's audio tracks, the one hls has selected, and the remembered
  // language. The ref hands the latest choice to a media instance created later in this view, so
  // a recreated adapter does not fall back to the language read at mount.
  const [audioTracks, setAudioTracks] = useState<readonly PlaybackAudioTrack[]>([]);
  const [selectedAudio, setSelectedAudio] = useState<string | null>(null);
  const [audioLanguage, setAudioLanguage] = useState(initialPrefs.audioLanguage);
  const audioLanguageRef = useRef(initialPrefs.audioLanguage);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);
  const pipSupported = typeof document !== 'undefined' && document.pictureInPictureEnabled === true;
  // Presentation-only chrome for the richer controls: buffered length painted behind the playhead, a
  // spinner while the media stalls, the replay affordance at the end, the auto-hide idle flag, the
  // hover time tooltip on the scrubber and the transient ±10s skip indicator.
  const [buffered, setBuffered] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [ended, setEnded] = useState(false);
  const [idle, setIdle] = useState(false);
  const [scrubHover, setScrubHover] = useState<{ ratio: number; time: number } | null>(null);
  const [skipHint, setSkipHint] = useState<'back' | 'forward' | null>(null);
  // The end-of-video "Up Next" ticker: a second count while it runs, null when idle or dismissed.
  const [autoplayCountdown, setAutoplayCountdown] = useState<number | null>(null);
  // Read once: a motion-sensitive viewer gets the card without an automatic jump — they press
  // "Play now" themselves. Matched at mount; the player is per-lesson so a live change is rare.
  const [prefersReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skipTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stop = useCallback(() => {
    pauseSelf();
    mediaRef.current?.stopLoad();
    setPlaying(false);
    if (heartbeatTimerRef.current !== undefined) clearTimeout(heartbeatTimerRef.current);
    if (mediaRetryTimerRef.current !== undefined) clearTimeout(mediaRetryTimerRef.current);
    if (mintRetryTimerRef.current !== undefined) clearTimeout(mintRetryTimerRef.current);
    mintRetryResolveRef.current?.();
    mintRetryResolveRef.current = undefined;
  }, [pauseSelf]);

  const terminalFailure = useCallback(
    (next: Exclude<PlayerFailure, null>, refresh: boolean) => {
      closeSeekChannel();
      heartbeatStoppedRef.current = true;
      stop();
      setFailure(next);
      if (refresh) void actions.refresh();
    },
    [actions, closeSeekChannel, stop],
  );

  const loadSession = useCallback(
    (resumeAt: number, mode: PlaybackReloadMode): Promise<void> => {
      if (mintRef.current !== undefined) return mintRef.current;
      closeSeekChannel();
      reloadModeRef.current = mode;
      pendingTimeRef.current = finiteTime(resumeAt);
      setStarting(true);
      const mint = (async () => {
        while (mediaRef.current !== undefined) {
          const result = await actions.play();
          if (!result.ok) {
            const directive = mintFailureDirective(result.error.code, mintRetriesRef.current);
            if (directive.kind === 'retry') {
              mintRetriesRef.current = directive.nextRetryCount;
              await new Promise<void>((resolve) => {
                mintRetryResolveRef.current = resolve;
                mintRetryTimerRef.current = setTimeout(() => {
                  mintRetryTimerRef.current = undefined;
                  mintRetryResolveRef.current = undefined;
                  resolve();
                }, directive.delayMs);
              });
              continue;
            } else {
              terminalFailure(
                directive.kind === 'denied' ? 'denied' : 'unavailable',
                directive.refresh,
              );
            }
            return;
          }
          mintRetriesRef.current = 0;
          sessionRef.current = result.value;
          clientSeqRef.current = result.value.clientSeq + 1;
          heartbeatStoppedRef.current = false;
          loadMedia(result.value.mediaPath);
          return;
        }
      })().finally(() => {
        setStarting(false);
        mintRef.current = undefined;
      });
      mintRef.current = mint;
      return mint;
    },
    [actions, closeSeekChannel, loadMedia, terminalFailure],
  );

  const queueHeartbeatRef = useRef<
    (reason: PlaybackHeartbeatReason) => Promise<'continue' | 'stop'>
  >(() => Promise.resolve('stop'));

  const handleMediaError = useCallback(
    (error: PlaybackMediaError) => {
      const directive = mediaFailureDirective(
        error.status,
        error.retryable,
        mediaRetriesRef.current,
        reloadModeRef.current,
        mintRef.current !== undefined,
        error.url,
        sessionRef.current?.mediaPath,
      );
      if (directive.kind === 'ignore') return;
      closeSeekChannel();
      if (directive.kind === 'await-verdict') {
        // A refused segment says only "not now" - the edge gives the same 403 to an expired
        // session, an evicted one and a revoked course (A7). Stop loading and let the heartbeat
        // answer, since it is the only place those three are distinguishable.
        mediaRef.current?.stopLoad();
        const ownedBefore = sessionRef.current?.playbackId;
        // Through the ref, because `queueHeartbeat` is declared below this handler and the
        // queue also keeps this out of the way of a cadence beat already in flight.
        void queueHeartbeatRef.current('tick').then((outcome) => {
          // A remint answers 'continue' too, and it has already reloaded the source - the slot
          // was merely expired and playback goes on. Only an unchanged session means the
          // heartbeat found nothing wrong, and then the refusal really was about access.
          if (outcome === 'continue' && sessionRef.current?.playbackId === ownedBefore)
            terminalFailure('denied', true);
        });
        return;
      }
      const video = videoRef.current;
      const resumeAt = finiteTime(video?.currentTime ?? positionRef.current);
      if (directive.kind === 'reload-course') {
        mediaRetriesRef.current = directive.nextRetryCount;
        mediaRef.current?.stopLoad();
        void actions.refresh().then(() => loadSession(resumeAt, 'missing'));
        return;
      }
      if (directive.kind === 'retry-media') {
        const session = sessionRef.current;
        if (session === undefined) {
          terminalFailure('unavailable', false);
          return;
        }
        mediaRetriesRef.current = directive.nextRetryCount;
        mediaRef.current?.stopLoad();
        mediaRetryTimerRef.current = setTimeout(() => {
          pendingTimeRef.current = resumeAt;
          loadMedia(session.mediaPath);
        }, directive.delayMs);
        return;
      }
      terminalFailure('unavailable', directive.refresh);
    },
    [actions, closeSeekChannel, loadMedia, loadSession, terminalFailure],
  );

  useEffect(() => {
    const video = videoElement;
    if (lesson.videoState !== 'ready' || video === null) return;
    const media = createMedia(
      video,
      {
        onReady() {
          if (loadDurationRef.current === null || videoRef.current !== video) return;
          reportDuration(video);
          const knownDuration = loadDurationRef.current;
          const resumeAt =
            knownDuration > 0
              ? Math.min(pendingTimeRef.current, knownDuration)
              : pendingTimeRef.current;
          video.currentTime = resumeAt;
          positionRef.current = finiteTime(video.currentTime);
          setPosition(positionRef.current);
          reloadModeRef.current = 'initial';
          void video.play();
        },
        onLevels: setQualities,
        onAudioTracks: setAudioTracks,
        onAudioTrack: setSelectedAudio,
        onCaptionSelection(selection) {
          setCaptionSelection(selection);
          captionSelectionRef.current?.({ mount, generation: generationRef.current, selection });
        },
        onError: handleMediaError,
      },
      { audioLanguage: audioLanguageRef.current },
    );
    mediaRef.current = media;
    setMediaKind(media.kind);
    return () => {
      closeSeekChannel();
      if (heartbeatTimerRef.current !== undefined) clearTimeout(heartbeatTimerRef.current);
      if (mediaRetryTimerRef.current !== undefined) clearTimeout(mediaRetryTimerRef.current);
      if (mintRetryTimerRef.current !== undefined) clearTimeout(mintRetryTimerRef.current);
      mintRetryResolveRef.current?.();
      mintRetryResolveRef.current = undefined;
      media.destroy();
      mediaRef.current = undefined;
      // The next instance reports its own manifest's tracks.
      setAudioTracks([]);
      setSelectedAudio(null);
    };
  }, [
    closeSeekChannel,
    createMedia,
    handleMediaError,
    lesson.videoState,
    videoElement,
    mount,
    reportDuration,
  ]);

  const heartbeatNow = useCallback(
    async (reason: PlaybackHeartbeatReason): Promise<'continue' | 'stop'> => {
      if (heartbeatStoppedRef.current) return 'stop';
      const session = sessionRef.current;
      if (session === undefined) return 'stop';
      const video = videoRef.current;
      const result = await actions.heartbeat({
        playbackId: session.playbackId,
        lessonId: lesson.id,
        positionSeconds: finiteTime(video?.currentTime ?? positionRef.current),
        clientSeq: clientSeqRef.current,
        reason,
      });
      if (result.ok) {
        clientSeqRef.current += 1;
        heartbeatBackoffRef.current = initialHeartbeatBackoffMs;
        return 'continue';
      }
      const directive = heartbeatFailureDirective(result.error.code, heartbeatBackoffRef.current);
      switch (directive.kind) {
        case 'remint': {
          const resumeAt = finiteTime(video?.currentTime ?? positionRef.current);
          mediaRef.current?.stopLoad();
          await loadSession(resumeAt, 'expired');
          return 'continue';
        }
        case 'taken-over':
          terminalFailure('taken-over', false);
          return 'stop';
        case 'denied':
          terminalFailure('denied', directive.refresh);
          return 'stop';
        case 'unavailable':
          terminalFailure('unavailable', directive.refresh);
          return 'stop';
        case 'retry':
          heartbeatBackoffRef.current = directive.delayMs;
          return 'continue';
      }
    },
    [actions, lesson.id, loadSession, terminalFailure],
  );

  const queueHeartbeat = useCallback(
    (reason: PlaybackHeartbeatReason): Promise<'continue' | 'stop'> => {
      const run = () => heartbeatNow(reason);
      const queued = heartbeatQueueRef.current.then(run, run);
      heartbeatQueueRef.current = queued;
      return queued;
    },
    [heartbeatNow],
  );

  useEffect(() => {
    queueHeartbeatRef.current = queueHeartbeat;
  }, [queueHeartbeat]);

  useEffect(() => {
    if (!playing || sessionRef.current === undefined) return;
    let cancelled = false;
    const cadenceMs = sessionRef.current.heartbeatSeconds * 1_000;
    let nextHeartbeatAt = Date.now() + cadenceMs;
    const schedule = () => {
      const delay = Math.max(0, nextHeartbeatAt - Date.now());
      heartbeatTimerRef.current = setTimeout(() => {
        const scheduledAt = nextHeartbeatAt;
        void queueHeartbeat('tick').then((outcome) => {
          if (cancelled || outcome === 'stop') return;
          const session = sessionRef.current;
          if (session === undefined) return;
          const nextDelay = nextHeartbeatDelayMs(
            session.heartbeatSeconds,
            heartbeatBackoffRef.current,
          );
          nextHeartbeatAt =
            heartbeatBackoffRef.current === initialHeartbeatBackoffMs
              ? scheduledAt + nextDelay
              : Date.now() + nextDelay;
          schedule();
        });
      }, delay);
    };
    schedule();
    return () => {
      cancelled = true;
      if (heartbeatTimerRef.current !== undefined) clearTimeout(heartbeatTimerRef.current);
    };
  }, [pauseSelf, playing, queueHeartbeat]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return;
      pauseSelf();
      setPlaying(false);
      void queueHeartbeat('hide');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [pauseSelf, queueHeartbeat]);

  useEffect(
    () => () => {
      void queueHeartbeatRef.current('nav');
    },
    [lesson.id],
  );

  useEffect(() => {
    if (restartAt === null || mediaRef.current === undefined) return;
    setRestartAt(null);
    void loadSession(restartAt, 'initial');
  }, [loadSession, restartAt, videoElement]);

  const seekTo = useCallback(
    (next: number) => {
      const video = videoRef.current;
      const knownDuration = loadDurationRef.current;
      if (video === null || knownDuration === null || knownDuration === 0) return;
      const bounded = Math.min(knownDuration, finiteTime(next));
      pendingTimeRef.current = bounded;
      video.currentTime = bounded;
      positionRef.current = bounded;
      setPosition(bounded);
      void queueHeartbeat('seek');
    },
    [queueHeartbeat],
  );
  const seekMs = useCallback((positionMs: number) => seekTo(positionMs / 1000), [seekTo]);

  // One toggle shared by the labelled control, a click on the frame and the keyboard, so every
  // affordance starts, resumes and pauses through the same path the session logic already guards.
  const togglePlay = useCallback(() => {
    if (playing) {
      pauseSelf();
      void queueHeartbeat('pause');
      return;
    }
    if (sessionRef.current === undefined) {
      void loadSession(position, 'initial');
      return;
    }
    void videoRef.current?.play();
  }, [playing, pauseSelf, queueHeartbeat, loadSession, position]);

  const applyMuted = useCallback((next: boolean) => {
    const video = videoRef.current;
    if (video !== null) video.muted = next;
    setMuted(next);
  }, []);
  const applyVolume = useCallback((next: number) => {
    const bounded = Math.max(0, Math.min(1, next));
    const video = videoRef.current;
    if (video !== null) {
      video.volume = bounded;
      // Nudging the volume off zero unmutes: a muted bar the student is dragging up should be heard.
      if (bounded > 0 && video.muted) video.muted = false;
    }
    setVolume(bounded);
  }, []);
  const applyRate = useCallback((next: number) => {
    const video = videoRef.current;
    if (video !== null) video.playbackRate = next;
    setRate(next);
  }, []);

  // Push the remembered prefs onto the element once it attaches; later user changes go straight to
  // the element through applyMuted/applyVolume/applyRate, so this runs only on attach.
  useEffect(() => {
    // Mutate through the ref, not the state element, so this reads as a DOM side-effect rather than
    // a forbidden write to a useState value; videoElement in the deps runs it on attach.
    const video = videoRef.current;
    if (video === null) return;
    video.volume = initialPrefs.volume;
    video.muted = initialPrefs.muted;
    video.playbackRate = initialPrefs.rate;
  }, [videoElement, initialPrefs]);

  // Remember the knobs for the next lesson. Writing the stored value back on mount is a harmless no-op.
  useEffect(() => {
    writePreferences({ volume, muted, rate, captionsOn, autoplayNext, audioLanguage });
  }, [volume, muted, rate, captionsOn, autoplayNext, audioLanguage]);

  // Drive the caption track from the remembered toggle rather than the <track default> attribute, so
  // the student's last choice wins. Re-applied when the track element appears (captions prop set).
  useEffect(() => {
    const track = trackRef.current?.track;
    if (track === undefined) return;
    track.mode = captionsOn && captions !== undefined ? 'showing' : 'hidden';
  }, [captionsOn, captions, captionsLanguage, videoElement]);

  // A brief ±10s indicator over the frame, the on-screen echo of a keyboard/gesture skip (YouTube's
  // double-tap ripple, Apple TV's skip badge). Purely decorative; the slider announces real seeks.
  const flashSkip = useCallback((direction: 'back' | 'forward') => {
    setSkipHint(direction);
    if (skipTimerRef.current !== undefined) clearTimeout(skipTimerRef.current);
    skipTimerRef.current = setTimeout(() => setSkipHint(null), 600);
  }, []);

  // Any pointer activity over the stage wakes the controls and re-arms the idle countdown — but only
  // while actually playing, so a paused player keeps its controls up (every player does this).
  const onActivity = useCallback(() => {
    setIdle(false);
    if (idleTimerRef.current !== undefined) clearTimeout(idleTimerRef.current);
    const video = videoRef.current;
    if (video !== null && !video.paused) {
      idleTimerRef.current = setTimeout(() => setIdle(true), IDLE_MS);
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    const frame = frameRef.current;
    if (frame === null) return;
    if (document.fullscreenElement === frame) void document.exitFullscreen();
    else void frame.requestFullscreen?.();
  }, []);
  const togglePictureInPicture = useCallback(() => {
    const video = videoRef.current;
    if (video === null || !pipSupported) return;
    if (document.pictureInPictureElement === video) void document.exitPictureInPicture();
    else void video.requestPictureInPicture?.();
  }, [pipSupported]);

  // One click on the frame = play/pause; a double click is a gesture, like YouTube and Hulu: the
  // left third rewinds 10s, the right third skips 10s, the centre toggles fullscreen. The single
  // action waits one double-click window so a double does not first flip play. The control bar sits
  // outside the frame, so its buttons never reach this handler.
  const onFrameClick = useCallback(
    (event: ReactMouseEvent) => {
      const frame = frameRef.current;
      if (frame === null) return;
      const rect = frame.getBoundingClientRect();
      const ratio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
      if (clickTimerRef.current !== undefined) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = undefined;
        if (ratio < 0.35) {
          seekTo(positionRef.current - SKIP_SECONDS);
          flashSkip('back');
        } else if (ratio > 0.65) {
          seekTo(positionRef.current + SKIP_SECONDS);
          flashSkip('forward');
        } else {
          toggleFullscreen();
        }
        return;
      }
      clickTimerRef.current = setTimeout(() => {
        clickTimerRef.current = undefined;
        togglePlay();
        // Hand focus to the stage so the keyboard shortcuts take over after a click on the video.
        stageRef.current?.focus();
      }, 250);
    },
    [seekTo, flashSkip, toggleFullscreen, togglePlay],
  );

  useEffect(() => {
    const onFullscreenChange = () =>
      setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    const video = videoElement;
    if (video === null) return;
    const onEnter = () => setIsPictureInPicture(true);
    const onLeave = () => setIsPictureInPicture(false);
    video.addEventListener('enterpictureinpicture', onEnter);
    video.addEventListener('leavepictureinpicture', onLeave);
    return () => {
      video.removeEventListener('enterpictureinpicture', onEnter);
      video.removeEventListener('leavepictureinpicture', onLeave);
    };
  }, [videoElement]);

  // Arm the auto-hide countdown when playback begins; a paused, ended or just-woken player shows its
  // controls. onActivity re-arms on every pointer move, so this only owns the start/stop transitions.
  useEffect(() => {
    if (!playing || ended) return;
    idleTimerRef.current = setTimeout(() => setIdle(true), IDLE_MS);
    return () => {
      if (idleTimerRef.current !== undefined) clearTimeout(idleTimerRef.current);
    };
  }, [playing, ended]);

  // The "Up Next" ticker. It is started by the ending itself (the `onEnded` handler, the event that
  // causes it), not by an effect reacting to state — so there is no synchronous setState-in-effect.
  // Running means a number; cancelling or toggling autoplay off sets it back to null. This effect only
  // synchronises the one-second tick with the running state, and parks at zero rather than going
  // negative; the sibling effect below fires the advance when it lands on zero. A cancel sets null
  // directly, which never reaches zero, so cancel can never be mistaken for a completed countdown.
  const autoplayRunning = autoplayCountdown !== null;
  useEffect(() => {
    if (!autoplayRunning) return;
    const timer = setInterval(() => {
      setAutoplayCountdown((value) => (value === null ? null : Math.max(0, value - 1)));
    }, 1000);
    return () => clearInterval(timer);
  }, [autoplayRunning]);
  useEffect(() => {
    if (autoplayCountdown === 0) onPlayNext?.();
  }, [autoplayCountdown, onPlayNext]);

  // The buffered length that reaches the playhead — painted as a track behind it. A gap before the
  // current time does not count: what matters is how far ahead the student can scrub without a stall.
  const refreshBuffered = useCallback(() => {
    const video = videoRef.current;
    if (video === null) return;
    const ranges = video.buffered;
    const current = video.currentTime;
    let end = current;
    for (let i = 0; i < ranges.length; i += 1) {
      if (ranges.start(i) <= current + 0.25 && ranges.end(i) >= end) end = ranges.end(i);
    }
    setBuffered(finiteTime(end));
  }, []);

  useEffect(
    () => () => {
      if (idleTimerRef.current !== undefined) clearTimeout(idleTimerRef.current);
      if (skipTimerRef.current !== undefined) clearTimeout(skipTimerRef.current);
      if (clickTimerRef.current !== undefined) clearTimeout(clickTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    const stage = stageRef.current;
    if (stage === null) return;
    const onKey = (event: KeyboardEvent) => {
      // Only when the stage itself holds focus: a key aimed at the slider or a button is theirs.
      if (event.target !== stage) return;
      const video = videoRef.current;
      const span = finiteTime(video?.duration ?? 0);
      switch (event.key) {
        case ' ':
        case 'k':
          event.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          event.preventDefault();
          seekTo(positionRef.current - 5);
          break;
        case 'ArrowRight':
          event.preventDefault();
          seekTo(positionRef.current + 5);
          break;
        case 'j':
          event.preventDefault();
          seekTo(positionRef.current - SKIP_SECONDS);
          flashSkip('back');
          break;
        case 'l':
          event.preventDefault();
          seekTo(positionRef.current + SKIP_SECONDS);
          flashSkip('forward');
          break;
        case 'Home':
          event.preventDefault();
          seekTo(0);
          break;
        case 'End':
          event.preventDefault();
          seekTo(span);
          break;
        case 'ArrowUp':
          event.preventDefault();
          applyVolume((video?.volume ?? 0) + 0.05);
          break;
        case 'ArrowDown':
          event.preventDefault();
          applyVolume((video?.volume ?? 0) - 0.05);
          break;
        // Frame step past the edges of a paused frame, YouTube's , / . — a no-op while playing.
        case ',':
          if (video?.paused === true) {
            event.preventDefault();
            seekTo(positionRef.current - 1 / 30);
          }
          break;
        case '.':
          if (video?.paused === true) {
            event.preventDefault();
            seekTo(positionRef.current + 1 / 30);
          }
          break;
        // shift+, / shift+. step the offered speeds (event.key is the shifted glyph).
        case '<':
          event.preventDefault();
          applyRate(steppedRate(video?.playbackRate ?? 1, -1));
          break;
        case '>':
          event.preventDefault();
          applyRate(steppedRate(video?.playbackRate ?? 1, 1));
          break;
        case 'f':
          event.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
          event.preventDefault();
          applyMuted(!video?.muted);
          break;
        default:
          // Digits 0–9 jump to that tenth of the video (0 = start, 5 = halfway), like every player.
          if (span > 0 && event.key >= '0' && event.key <= '9') {
            event.preventDefault();
            seekTo((span * (event.key.charCodeAt(0) - 48)) / 10);
          }
          break;
      }
    };
    stage.addEventListener('keydown', onKey);
    return () => stage.removeEventListener('keydown', onKey);
  }, [togglePlay, seekTo, toggleFullscreen, applyMuted, applyVolume, applyRate, flashSkip]);

  // A blob URL rather than an endpoint: the transcript is already in memory, so a second request
  // would fetch what the page holds. Revoked on change and on unmount — an object URL outlives
  // the element that used it and would otherwise leak for the life of the document.
  const captionsUrl = useMemo(
    () =>
      captions === undefined
        ? null
        : URL.createObjectURL(new Blob([captions], { type: 'text/vtt' })),
    [captions],
  );
  useEffect(() => {
    if (captionsUrl === null) return;
    return () => URL.revokeObjectURL(captionsUrl);
  }, [captionsUrl]);

  useLayoutEffect(() => {
    onPlaybackChannel?.({
      positionMs: position * 1000,
      seek: failure === null && lesson.videoState === 'ready' && duration > 0 ? seekMs : null,
    });
  }, [duration, failure, lesson.videoState, onPlaybackChannel, position, seekMs]);

  if (lesson.videoState === null) return null;
  if (lesson.videoState === 'processing') return <EmptyState title={t('learn.video.processing')} />;
  if (lesson.videoState === 'failed') return <ErrorState title={t('learn.video.failed')} />;

  if (failure !== null) {
    const title =
      failure === 'taken-over'
        ? t('learn.video.takenOver')
        : failure === 'denied'
          ? t('learn.video.denied')
          : t('learn.video.unavailable');
    return (
      <ErrorState
        title={title}
        onRetry={() => {
          closeSeekChannel();
          mintRetriesRef.current = 0;
          mediaRetriesRef.current = 0;
          setFailure(null);
          setRestartAt(position);
        }}
        retryLabel={t('learn.video.playAgain')}
      />
    );
  }

  const qualityOptions = [
    { id: 'auto', label: t('learn.video.qualityAuto') },
    ...qualities.map((quality) => ({
      id: String(quality.id),
      label: quality.label,
    })),
  ];

  const audioOptions = audioTrackOptions(audioTracks);
  const shownAudio =
    audioTracks[exactAudioTrackIndex(audioTracks, selectedAudio)]?.language ??
    predictedAudioLanguage(audioTracks, null) ??
    '';

  const speedOptions = PLAYBACK_RATES.map((value) => ({
    id: String(value),
    label: `${value}×`,
  }));
  const boundedDuration = Math.max(1, duration);

  return (
    <section
      className="lesson-player"
      aria-labelledby="lesson-player-title"
      data-caption-selection={
        captionSelection.state === 'confirmed'
          ? `confirmed:${captionSelection.language.toLowerCase()}`
          : captionSelection.state
      }
    >
      <h2 id="lesson-player-title">{t('learn.video.heading')}</h2>
      {/* The whole player is one surface: the frame and its controls read as a single media object
          rather than a video followed by a form. The stage is focusable only programmatically
          (tabIndex -1) — a click on the video focuses it — so Space/arrows/F/M drive playback
          without adding a tab stop ahead of the controls. The handler (attached in an effect) acts
          only when the stage itself is the focus target, so the slider's arrows and the buttons
          keep their own keys. */}
      <div
        className="lesson-player-stage"
        data-playing={playing || undefined}
        data-idle={(idle && playing && !ended) || undefined}
        tabIndex={-1}
        aria-label={t('learn.video.controls')}
        ref={stageRef}
        onPointerMove={onActivity}
        onPointerDown={onActivity}
        onFocusCapture={() => setIdle(false)}
      >
        <div className="lesson-player-frame" ref={frameRef}>
          {/*
            oxlint-disable-next-line jsx-a11y/media-has-caption -- A <track> IS attached whenever the
            lesson has a transcript (see captionsUrl above). It cannot be unconditional: a lesson
            without a transcript has nothing to attach, and an empty track is exactly the misleading
            thing the Phase 6 comment warned about. The rule cannot express "captions when they
            exist", so the suppression stays — with an accurate reason this time.
          */}
          <video
            ref={attachVideo}
            aria-label={lesson.title}
            onClick={onFrameClick}
            onVolumeChange={(event) => {
              setMuted(event.currentTarget.muted);
              setVolume(event.currentTarget.volume);
            }}
            onRateChange={(event) => setRate(event.currentTarget.playbackRate)}
            onDurationChange={(event) => reportDuration(event.currentTarget)}
            onProgress={refreshBuffered}
            onWaiting={() => setWaiting(true)}
            onCanPlay={() => setWaiting(false)}
            onSeeked={() => setWaiting(false)}
            onPlay={() => setEnded(false)}
            onTimeUpdate={(event) => {
              positionRef.current = finiteTime(event.currentTarget.currentTime);
              mediaRetriesRef.current = 0;
              setPosition(positionRef.current);
              setWaiting(false);
              refreshBuffered();
            }}
            onPause={() => {
              setPlaying(false);
              // A pause we caused has already recorded its own reason. One from anywhere else -
              // the media hub, picture-in-picture, a media key - is an exit like any other, and
              // without a write the student loses everything watched since the last beat.
              if (selfPausedRef.current) {
                selfPausedRef.current = false;
                return;
              }
              void queueHeartbeatRef.current('pause');
            }}
            onPlaying={() => {
              setPlaying(true);
              setWaiting(false);
              setEnded(false);
              // A fresh play starts with the controls up; the idle timer re-arms from here.
              setIdle(false);
            }}
            onEnded={(event) => {
              positionRef.current = finiteTime(event.currentTarget.currentTime);
              setPosition(positionRef.current);
              setPlaying(false);
              setWaiting(false);
              setEnded(true);
              // Start the Up Next ticker here, where the ending happens, only when the next lesson is
              // a real autoplay target and the viewer has not opted out (preference, reduced motion).
              if (
                nextLesson != null &&
                onPlayNext !== undefined &&
                autoplayNext &&
                !prefersReducedMotion
              )
                setAutoplayCountdown(AUTOPLAY_SECONDS);
              void queueHeartbeat('ended');
            }}
            playsInline
          >
            {captionsUrl === null || captionsLanguage === undefined ? null : (
              // No `default`: the caption track starts hidden and the remembered toggle in the gear
              // menu drives its mode (see the captions effect above), so the student's choice wins.
              <track
                key={captionsLanguage}
                ref={trackRef}
                kind="captions"
                src={captionsUrl}
                srcLang={captionsLanguage}
                label={t('learn.transcript.heading')}
              />
            )}
          </video>
          {/* Buffering wins over every other overlay: a stall mid-play must show the spinner, not the
              big-play glyph. Then the end-of-video replay, then the paused big-play. */}
          {waiting || starting ? (
            <span className="lesson-player-spinner" aria-hidden="true" />
          ) : ended && nextLesson != null ? (
            // A labelled group of the end-card's controls. oxlint's prefer-tag-over-role points at
            // fieldset/hgroup, but those are for form-field and heading grouping; this is a set of
            // related buttons, which role="group" with an accessible name is exactly the ARIA for.
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            <div className="lesson-player-upnext" role="group" aria-label={t('learn.video.upNext')}>
              <p className="lesson-player-upnext-eyebrow">{t('learn.video.upNext')}</p>
              <p className="lesson-player-upnext-title">{nextLesson.title}</p>
              {autoplayCountdown !== null && (
                <p className="lesson-player-upnext-count" aria-live="polite">
                  {t('learn.video.autoplayIn', { seconds: autoplayCountdown })}
                </p>
              )}
              <div className="lesson-player-upnext-actions">
                <Button
                  type="button"
                  onPress={() => {
                    setAutoplayCountdown(null);
                    onPlayNext?.();
                  }}
                >
                  {t('learn.video.playNext')}
                </Button>
                {autoplayCountdown !== null ? (
                  <button
                    type="button"
                    className="lesson-player-upnext-secondary"
                    onClick={() => setAutoplayCountdown(null)}
                  >
                    {t('learn.video.cancel')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="lesson-player-upnext-secondary"
                    onClick={() => {
                      setEnded(false);
                      seekTo(0);
                      void videoRef.current?.play();
                    }}
                  >
                    {t('learn.video.replay')}
                  </button>
                )}
              </div>
            </div>
          ) : ended ? (
            <button
              type="button"
              className="lesson-player-replay"
              onClick={() => {
                setEnded(false);
                seekTo(0);
                void videoRef.current?.play();
              }}
            >
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none">
                <path
                  d="M4 12a8 8 0 1 1 2.3 5.6M4 12V7m0 5h5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t('learn.video.replay')}
            </button>
          ) : !playing ? (
            <span className="lesson-player-bigplay" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="44" height="44" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          ) : null}
          {skipHint !== null && (
            <span
              className={`lesson-player-skip lesson-player-skip--${skipHint}`}
              aria-hidden="true"
            >
              {skipHint === 'back' ? `-${SKIP_SECONDS}` : `+${SKIP_SECONDS}`}
            </span>
          )}
        </div>
        <div className="lesson-player-controlbar">
          <div className="lesson-player-scrubrow">
            <span className="lesson-player-time">{clockTime(position)}</span>
            <div
              className="lesson-player-seekwrap"
              onPointerMove={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                const ratio =
                  box.width > 0
                    ? Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
                    : 0;
                setScrubHover({ ratio, time: ratio * boundedDuration });
              }}
              onPointerLeave={() => setScrubHover(null)}
            >
              <span className="lesson-player-rail" aria-hidden="true">
                <span
                  className="lesson-player-buffered"
                  style={{
                    width: `${Math.max(0, Math.min(100, (buffered / boundedDuration) * 100))}%`,
                  }}
                />
                <span
                  className="lesson-player-played"
                  style={{
                    width: `${Math.max(0, Math.min(100, (Math.min(position, boundedDuration) / boundedDuration) * 100))}%`,
                  }}
                />
              </span>
              <input
                className="lesson-player-seek"
                type="range"
                aria-label={t('learn.video.position')}
                min={0}
                max={boundedDuration}
                step={1}
                value={Math.min(position, boundedDuration)}
                onChange={(event) => seekTo(Number(event.currentTarget.value))}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                  event.preventDefault();
                  seekTo(position + (event.key === 'ArrowRight' ? 5 : -5));
                }}
              />
              {scrubHover !== null && (
                <span
                  className="lesson-player-scrubtip"
                  aria-hidden="true"
                  style={{ left: `${scrubHover.ratio * 100}%` }}
                >
                  {clockTime(scrubHover.time)}
                </span>
              )}
            </div>
            <span className="lesson-player-time lesson-player-time--total">
              {clockTime(duration)}
            </span>
          </div>
          <div className="lesson-player-buttons">
            <div className="lesson-player-primary">
              <AriaButton
                type="button"
                className="lesson-player-iconbtn"
                isDisabled={starting}
                onPress={togglePlay}
                aria-label={
                  starting
                    ? t('learn.video.starting')
                    : playing
                      ? t('learn.video.pause')
                      : t('learn.video.play')
                }
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                  fill="currentColor"
                >
                  {playing ? <path d="M7 5h4v14H7zm6 0h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
                </svg>
              </AriaButton>
              <div className="lesson-player-volume">
                <button
                  type="button"
                  className="lesson-player-iconbtn"
                  aria-label={muted ? t('learn.video.unmute') : t('learn.video.mute')}
                  aria-pressed={muted}
                  onClick={() => applyMuted(!muted)}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path
                      d="M4 9v6h4l5 4V5L8 9H4z"
                      fill="currentColor"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                    {muted ? (
                      <path
                        d="M16 9l5 6m0-6l-5 6"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        fill="none"
                      />
                    ) : (
                      <path
                        d="M16.5 8.5a5 5 0 0 1 0 7M18.8 6.2a8 8 0 0 1 0 11.6"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        fill="none"
                      />
                    )}
                  </svg>
                </button>
                <input
                  className="lesson-player-volumeslider"
                  type="range"
                  aria-label={t('learn.video.volume')}
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(event) => applyVolume(Number(event.currentTarget.value))}
                />
              </div>
            </div>
            <div className="lesson-player-tools">
              <PlayerSettingsMenu
                label={t('learn.video.settings')}
                speed={{
                  label: t('learn.video.speed'),
                  value: String(rate),
                  options: speedOptions,
                  onChange: (key) => {
                    const next = Number(key);
                    if (Number.isFinite(next)) applyRate(next);
                  },
                }}
                {...(mediaKind === 'hls'
                  ? {
                      quality: {
                        label: t('learn.video.quality'),
                        value: qualityKey,
                        options: qualityOptions,
                        onChange: (key) => {
                          setQualityKey(key);
                          if (key === 'auto') mediaRef.current?.selectLevel('auto');
                          else {
                            const level = Number(key);
                            if (Number.isInteger(level)) mediaRef.current?.selectLevel(level);
                          }
                        },
                      },
                    }
                  : {})}
                {...(mediaKind === 'hls' && audioTracks.length >= 2
                  ? {
                      audio: {
                        label: t('learn.video.audio'),
                        value: shownAudio,
                        options: audioOptions,
                        onChange: (language) => {
                          // Remembered only when the manifest really has it (D-S7-2).
                          if (mediaRef.current?.selectAudioTrack(language) !== true) return;
                          audioLanguageRef.current = language;
                          setAudioLanguage(language);
                        },
                      },
                    }
                  : {})}
                {...(captionsNoneForTrack
                  ? { captionsNoneForTrack: t('learn.video.captionsNoneForTrack') }
                  : {})}
                {...(captionsUrl === null || captionsNoneForTrack
                  ? {}
                  : {
                      captions: {
                        label: t('learn.video.captions'),
                        isOn: captionsOn,
                        onChange: setCaptionsOn,
                      },
                    })}
                {...(nextLesson == null
                  ? {}
                  : {
                      autoplay: {
                        label: t('learn.video.autoplay'),
                        isOn: autoplayNext,
                        onChange: (on) => {
                          setAutoplayNext(on);
                          // Turning it off mid-countdown stops the pending advance at once.
                          if (!on) setAutoplayCountdown(null);
                        },
                      },
                    })}
              />
              {pipSupported && (
                <button
                  type="button"
                  className="lesson-player-iconbtn"
                  aria-label={isPictureInPicture ? t('learn.video.pipExit') : t('learn.video.pip')}
                  aria-pressed={isPictureInPicture}
                  onClick={togglePictureInPicture}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none">
                    <rect
                      x="3"
                      y="4"
                      width="18"
                      height="14"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <rect x="11" y="10" width="8" height="6" rx="1" fill="currentColor" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                className="lesson-player-iconbtn"
                aria-label={
                  isFullscreen ? t('learn.video.fullscreenExit') : t('learn.video.fullscreen')
                }
                aria-pressed={isFullscreen}
                onClick={toggleFullscreen}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {isFullscreen ? (
                    <path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5" />
                  ) : (
                    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5m11-5v5h-5" />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
