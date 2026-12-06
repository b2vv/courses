import { useState } from 'react';
import {
  deferredConfirmation,
  openConfirmationWithKeyboard,
  pressConfirmWithKeyboard,
} from '../../../test/confirm-action';
import { describe, expect, it } from '@rstest/core';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { createI18n, I18nProvider } from '../../../app/providers/i18n';
import type { AudioTrack, AudioTrackState } from '../domain/audio-track';
import type { LessonVideo } from '../domain/video';
import {
  LessonAudioTracksView,
  type CourseEditorAudio,
  type LessonAudioTracksActions,
  type LessonAudioTracksState,
} from './LessonAudioTracksField';
import { LessonVideoField, type LessonVideoFieldActions } from './LessonVideoField';

const lessonId = '20000000-0000-4000-8000-000000000001';
const videoId = '50000000-0000-4000-8000-000000000001';
const embeddedId = '60000000-0000-4000-8000-000000000001';
const dubId = '60000000-0000-4000-8000-000000000002';

function track(trackId: string, state: AudioTrack['state'], overrides: Partial<AudioTrack> = {}) {
  return {
    trackId,
    videoId,
    kind: 'uploaded',
    language: 'en',
    label: 'English',
    isDefault: false,
    multilingual: false,
    state,
    updatedAt: '2026-11-13T12:00:00.000000Z',
    ...overrides,
  } satisfies AudioTrack;
}

const embedded = track(embeddedId, 'ready', {
  kind: 'embedded',
  language: 'uk',
  label: 'Українська',
  isDefault: true,
});

type Calls = { readonly [K in keyof LessonAudioTracksActions]: unknown[][] };

function actions(overrides: Partial<LessonAudioTracksActions> = {}) {
  const calls: Calls = {
    upload: [],
    resume: [],
    cancel: [],
    rename: [],
    setDefault: [],
    remove: [],
  };
  const record =
    <K extends keyof LessonAudioTracksActions>(name: K) =>
    async (...args: unknown[]) => {
      calls[name].push(args);
      return null;
    };
  const value: LessonAudioTracksActions = {
    upload: record('upload'),
    resume: record('resume'),
    cancel: record('cancel'),
    rename: record('rename'),
    setDefault: record('setDefault'),
    remove: record('remove'),
    ...overrides,
  };
  return { value, calls };
}

function renderView(
  tracks: readonly AudioTrack[] | undefined,
  fieldActions: LessonAudioTracksActions = actions().value,
  assetState: AudioTrackState = 'ready',
  state: Partial<LessonAudioTracksState> = {},
) {
  return render(
    <I18nProvider instance={createI18n('en')}>
      <main>
        <LessonAudioTracksView
          videoId={videoId}
          assetState={assetState}
          state={{ data: tracks, isLoading: false, ...state }}
          actions={fieldActions}
        />
      </main>
    </I18nProvider>,
  );
}

function fileInput(container: HTMLElement, index = 0): HTMLInputElement {
  const input = container.querySelectorAll<HTMLInputElement>('input[type="file"]').item(index);
  if (input === null) throw new Error('The file control was not rendered');
  return input;
}

const videoActions: LessonVideoFieldActions = {
  upload: async () => null,
  resume: async () => null,
  retry: async () => null,
  cancel: async () => null,
};

function video(state: LessonVideo['state'], overrides: Partial<LessonVideo> = {}): LessonVideo {
  return {
    lessonId,
    videoId,
    state,
    generation: 1,
    originalName: 'lesson.mp4',
    receivedBytes: 12,
    declaredBytes: 12,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function renderVideoField(rows: readonly LessonVideo[]) {
  const asked: string[] = [];
  const audio: CourseEditorAudio = {
    useTracks: (id) => {
      asked.push(id);
      return { data: [], isLoading: false };
    },
    actions: actions().value,
  };
  render(
    <I18nProvider instance={createI18n('en')}>
      <main>
        <LessonVideoField
          lessonId={lessonId}
          isSaved
          rows={rows}
          isLoading={false}
          actions={videoActions}
          audio={audio}
        />
      </main>
    </I18nProvider>,
  );
  return asked;
}

describe('lesson audio tracks field', () => {
  it.each([
    { name: 'no video', rows: [], shown: false },
    { name: 'a processing video', rows: [video('processing')], shown: false },
    { name: 'a ready video', rows: [video('ready')], shown: true },
    { name: 'a video waiting for audio', rows: [video('awaiting_audio')], shown: true },
  ])('D-L2-1 shows the audio section for $name: $shown', ({ rows, shown }) => {
    const asked = renderVideoField(rows);
    expect(screen.queryByRole('region', { name: 'Audio tracks' }) !== null).toBe(shown);
    expect(asked.length > 0).toBe(shown);
  });

  it('D-L2-8 a newer video-only asset is the shown video and explains the missing sound', () => {
    const replacement = '50000000-0000-4000-8000-000000000002';
    const asked = renderVideoField([
      video('ready', { generation: 1 }),
      video('awaiting_audio', { videoId: replacement, generation: 2 }),
    ]);
    expect(screen.getByText('Waiting for an audio track')).toBeTruthy();
    expect(screen.getByText(/has no sound/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Replace video' })).toBeTruthy();
    expect(asked).toContain(replacement);
  });

  it('D-L2-8 a stale older video-only asset never hides the Ready video', () => {
    const stale = '50000000-0000-4000-8000-000000000002';
    const asked = renderVideoField([
      video('ready', { generation: 2 }),
      video('awaiting_audio', { videoId: stale, generation: 1 }),
    ]);
    expect(screen.getByText('Ready')).toBeTruthy();
    expect(asked).not.toContain(stale);
  });

  it('uploads after a language and a name are chosen, exposes progress, and passes axe', async () => {
    const user = userEvent.setup();
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const captured: unknown[] = [];
    const { container } = renderView(
      [embedded],
      actions({
        upload: async (_videoId, metadata, _file, onProgress) => {
          captured.push(metadata);
          onProgress({ receivedBytes: 3, declaredBytes: 12 });
          await pending;
          return null;
        },
      }).value,
    );

    expect(screen.getByRole('button', { name: 'Upload audio' }).getAttribute('data-disabled')).toBe(
      'true',
    );
    await user.click(screen.getByRole('button', { name: /Track language/ }));
    // The embedded track holds uk: one track per language, so it is not offered again.
    expect(screen.queryByRole('option', { name: 'Ukrainian' })).toBeNull();
    expect(screen.getByRole('option', { name: 'Undetermined' })).toBeTruthy();
    await user.click(screen.getByRole('option', { name: 'English' }));
    await user.type(screen.getByRole('textbox', { name: 'Track name' }), 'English dub');
    await user.upload(fileInput(container), new File(['audio bytes!'], 'dub.m4a'));

    const progress = await screen.findByRole('progressbar', { name: 'Uploading audio' });
    expect(progress.getAttribute('aria-valuenow')).toBe('25');
    expect(captured).toEqual([{ language: 'en', label: 'English dub', multilingual: false }]);
    expect((await axe.run(container)).violations).toEqual([]);
    if (release === undefined) throw new Error('The upload was not initialized');
    release();
    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
  });

  it('a failed track frees its language for a new upload', async () => {
    const user = userEvent.setup();
    renderView([embedded, track(dubId, 'failed', { language: 'pl', label: 'Polski' })]);
    await user.click(screen.getByRole('button', { name: /Track language/ }));
    expect(screen.getByRole('option', { name: 'Polish' })).toBeTruthy();
  });

  it('multi-subtitles MS1: a track stored as EN is English, takes English from the upload list and is named in its editor', async () => {
    const user = userEvent.setup();
    const upper = { ...embedded, language: 'EN', label: 'Original' };
    renderView([upper]);
    expect(screen.getByRole('button', { name: 'Edit track Original (English)' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Track language/ }));
    expect(screen.queryByRole('option', { name: 'English' })).toBeNull();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Edit track Original (English)' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Track language/ }));
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options.filter((text) => text === 'English')).toHaveLength(1);
    expect(options).not.toContain('EN');
  });

  it('refuses a name the HLS manifest cannot carry before any file is picked', async () => {
    const user = userEvent.setup();
    renderView([embedded]);
    await user.click(screen.getByRole('button', { name: /Track language/ }));
    await user.click(screen.getByRole('option', { name: 'English' }));
    await user.type(screen.getByRole('textbox', { name: 'Track name' }), 'Say "hi"');
    expect(screen.getByRole('button', { name: 'Upload audio' }).getAttribute('data-disabled')).toBe(
      'true',
    );
    expect(screen.getByText(/no quotes or control characters/)).toBeTruthy();
  });

  it('D-L2-2 an interrupted track offers resume and cancel from the list alone', async () => {
    const user = userEvent.setup();
    const recorded = actions();
    const pending = deferredConfirmation();
    const interrupted = track(dubId, 'uploading');
    function AudioField() {
      const [tracks, setTracks] = useState([embedded, interrupted]);
      return (
        <LessonAudioTracksView
          videoId={videoId}
          assetState="ready"
          state={{ data: tracks, isLoading: false }}
          actions={{
            ...recorded.value,
            cancel: async (row) => {
              const result = await recorded.value.cancel(row);
              if (recorded.calls.cancel.length === 1) await pending.promise;
              setTracks([embedded]);
              return result;
            },
          }}
        />
      );
    }
    const { container } = render(
      <I18nProvider instance={createI18n('en')}>
        <AudioField />
      </I18nProvider>,
    );

    expect(screen.getByText(/upload was interrupted/i)).toBeTruthy();
    const file = new File(['abc'], 'dub.m4a');
    // The new-track form has its own file control after the row's resume control.
    await user.upload(fileInput(container, 0), file);
    await waitFor(() => expect(recorded.calls.resume).toHaveLength(1));
    expect(recorded.calls.resume[0]?.[0]).toEqual(interrupted);
    const trigger = screen.getByRole('button', { name: 'Cancel upload' });
    await openConfirmationWithKeyboard(user, trigger, 'Cancel');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(recorded.calls.cancel).toHaveLength(0);
    const dialog = await openConfirmationWithKeyboard(user, trigger, 'Cancel');
    const confirm = dialog.getByRole('button', { name: 'Cancel upload' });
    await pressConfirmWithKeyboard(user, confirm);
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(confirm);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(recorded.calls.cancel).toHaveLength(1));
    expect(document.activeElement).toBe(confirm);
    expect(recorded.calls.cancel[0]?.[0]).toEqual(interrupted);
    await act(async () => pending.reject(new Error('unavailable')));
    expect(await dialog.findByRole('alert')).toBeTruthy();
    expect(document.activeElement).toBe(confirm);
    await user.keyboard('{Enter}');
    expect(recorded.calls.cancel).toEqual([[interrupted], [interrupted]]);
    expect(screen.queryByRole('button', { name: 'Cancel upload' })).toBeNull();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Audio tracks' })),
    );
  });

  it('D-L2-4 offers default only on a Ready track that is not already the default', async () => {
    const user = userEvent.setup();
    const recorded = actions();
    const dub = track(dubId, 'ready');
    renderView(
      [
        embedded,
        dub,
        track('60000000-0000-4000-8000-000000000003', 'processing', {
          language: 'pl',
          label: 'Polski',
        }),
      ],
      recorded.value,
    );

    const buttons = screen.getAllByRole('button', { name: /the default track/ });
    expect(buttons).toHaveLength(1);
    await user.click(
      screen.getByRole('button', { name: 'Make English (English) the default track' }),
    );
    await waitFor(() => expect(recorded.calls.setDefault).toEqual([[dub]]));
    expect(
      screen.getByRole('progressbar', { name: 'Processing track Polski (Polish)' }),
    ).toBeTruthy();
  });

  it('D-L2-4 keeps the last Ready track of a Ready asset, and deletes only after confirmation', async () => {
    const user = userEvent.setup();
    const recorded = actions();
    const { unmount } = renderView([embedded], recorded.value);
    expect(screen.queryByRole('button', { name: /Delete track/ })).toBeNull();
    expect(screen.getByText(/last ready track/)).toBeTruthy();
    unmount();

    const failed = track(dubId, 'failed');
    renderView([embedded, failed], recorded.value);
    await user.click(screen.getByRole('button', { name: 'Delete track English (English)' }));
    expect(recorded.calls.remove).toHaveLength(0);
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete track' }),
    );
    await waitFor(() => expect(recorded.calls.remove).toEqual([[failed]]));
  });

  it('D-L2-4 lets a video-only asset delete its only Ready track', () => {
    renderView([track(dubId, 'ready')], actions().value, 'awaiting_audio');
    expect(screen.getByRole('button', { name: 'Delete track English (English)' })).toBeTruthy();
    expect(screen.getByText(/first ready audio track makes the video watchable/)).toBeTruthy();
  });

  it('edits the language and name of a track in a dialog', async () => {
    const user = userEvent.setup();
    const recorded = actions();
    renderView([embedded], recorded.value);
    await user.click(screen.getByRole('button', { name: 'Edit track Українська (Ukrainian)' }));
    const dialog = screen.getByRole('dialog');
    const name = within(dialog).getByRole('textbox', { name: 'Track name' });
    await user.clear(name);
    await user.type(name, 'Оригінал');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(recorded.calls.rename).toEqual([[embedded, 'uk', 'Оригінал', false]]),
    );
  });

  it('submitting the edit dialog does not submit the course form it is rendered within', async () => {
    // The dialog is portaled, but React bubbles submit through the component tree: inside the
    // course editor's <form> an unstopped submit also saved the course (MS3c e2e, 2026-11-17).
    const user = userEvent.setup();
    const recorded = actions();
    const outer: string[] = [];
    render(
      <I18nProvider instance={createI18n('en')}>
        <main>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              outer.push('course');
            }}
          >
            <LessonAudioTracksView
              videoId={videoId}
              assetState="ready"
              state={{ data: [embedded], isLoading: false }}
              actions={recorded.value}
            />
          </form>
        </main>
      </I18nProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Edit track Українська (Ukrainian)' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(recorded.calls.rename).toHaveLength(1));
    expect(outer).toEqual([]);
  });

  it('shows a 409 language conflict from a race as a named error', async () => {
    const user = userEvent.setup();
    const { container } = renderView(
      [embedded],
      actions({ upload: async () => 'duplicate_language' }).value,
    );
    await user.click(screen.getByRole('button', { name: /Track language/ }));
    await user.click(screen.getByRole('option', { name: 'English' }));
    await user.type(screen.getByRole('textbox', { name: 'Track name' }), 'English');
    await user.upload(fileInput(container), new File(['abc'], 'dub.m4a'));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'This language already has a track.',
    );
  });

  it('shows a localized degraded state and no upload form while the list is unavailable', () => {
    const { container } = renderView(undefined, actions().value, 'ready', {
      error: 'dependency_unavailable',
    });
    expect(screen.getByRole('alert').textContent).toContain(
      'Audio service is temporarily unavailable.',
    );
    expect(screen.queryByRole('button', { name: 'Upload audio' })).toBeNull();
    expect(container.innerHTML).not.toMatch(/[Ѐ-ӿ]/u);
  });
});

it.each([false, true])(
  'new switch initializes from multilingualDefault=%s and uploads the selected mode',
  async (multilingualDefault) => {
    const user = userEvent.setup();
    const recorded = actions();
    const { container } = renderView([], recorded.value, 'ready', { multilingualDefault });
    const toggle = screen.getByRole('switch', { name: 'Multiple languages' });
    expect(toggle).toHaveProperty('checked', multilingualDefault);
    await user.click(toggle);
    expect(toggle).toHaveProperty('checked', !multilingualDefault);
    await user.click(screen.getByRole('button', { name: /Choose a language Track language/ }));
    await user.click(await screen.findByRole('option', { name: 'English' }));
    await user.type(screen.getByRole('textbox', { name: 'Track name' }), 'Dub');
    await user.upload(fileInput(container), new File(['audio'], 'dub.m4a', { type: 'audio/mp4' }));
    await waitFor(() => expect(recorded.calls.upload).toHaveLength(1));
    expect(recorded.calls.upload[0]?.[1]).toEqual({
      language: 'en',
      label: 'Dub',
      multilingual: !multilingualDefault,
    });
  },
);

it('row switch toggles with Space, sends complete metadata and keeps focus while pending/error', async () => {
  const user = userEvent.setup();
  let finish: ((code: 'dependency_unavailable') => void) | undefined;
  const calls: unknown[][] = [];
  const row = track(dubId, 'ready', { multilingual: true });
  renderView(
    [row],
    actions({
      rename: async (...args) => {
        calls.push(args);
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
    }).value,
  );
  const toggle = within(screen.getByRole('listitem')).getByRole('switch', {
    name: `Multiple languages in track ${row.label} (English)`,
  });
  expect(toggle).toHaveProperty('checked', true);
  toggle.focus();
  await user.keyboard(' ');
  expect(calls).toEqual([[row, row.language, row.label, false]]);
  expect(toggle.getAttribute('aria-disabled')).toBe('true');
  expect(toggle.getAttribute('aria-readonly')).toBe('true');
  expect(document.activeElement).toBe(toggle);
  await user.keyboard(' ');
  expect(calls).toHaveLength(1);
  if (finish === undefined) throw new Error('switch did not start PATCH');
  finish('dependency_unavailable');
  expect(await screen.findByRole('alert')).toBeTruthy();
  await waitFor(() => expect(toggle.getAttribute('aria-disabled')).toBe('false'));
  expect(document.activeElement).toBe(toggle);
});

it('upload and row switches have distinct hints, and successful upload resets the server default', async () => {
  const user = userEvent.setup();
  let finish: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const metadata: unknown[] = [];
  const { container } = renderView(
    [embedded, track(dubId, 'ready')],
    actions({
      upload: async (_id, input) => {
        metadata.push(input);
        await pending;
        return null;
      },
    }).value,
    'ready',
    { multilingualDefault: true },
  );
  const upload = screen.getByRole('switch', { name: 'Multiple languages' });
  const switches = screen.getAllByRole('switch');
  const descriptions = switches.map((toggle) => toggle.getAttribute('aria-describedby'));
  expect(new Set(descriptions).size).toBe(3);
  for (const id of descriptions) {
    expect(id).toBeTruthy();
    expect(document.getElementById(id ?? '')?.textContent).toBe(
      'Recognition detects the language of each passage.',
    );
  }
  expect(upload).toHaveProperty('checked', true);
  await user.click(upload);
  await user.click(screen.getByRole('button', { name: /Choose a language Track language/ }));
  await user.click(screen.getByRole('option', { name: 'Polish' }));
  await user.type(screen.getByRole('textbox', { name: 'Track name' }), 'Dub');
  await user.upload(fileInput(container), new File(['audio'], 'dub.m4a', { type: 'audio/mp4' }));
  await waitFor(() => expect(metadata).toHaveLength(1));
  // Upload progress replaces the new-track form until the transfer finishes.
  expect(screen.queryByRole('switch', { name: 'Multiple languages' })).toBeNull();
  if (!finish) throw new Error('upload not started');
  finish();
  const reset = await screen.findByRole('switch', { name: 'Multiple languages' });
  expect(reset).toHaveProperty('checked', true);
  await user.click(screen.getByRole('button', { name: /Choose a language Track language/ }));
  await user.click(screen.getByRole('option', { name: 'Polish' }));
  await user.type(screen.getByRole('textbox', { name: 'Track name' }), 'Again');
  await user.upload(fileInput(container), new File(['audio'], 'again.m4a', { type: 'audio/mp4' }));
  await waitFor(() => expect(metadata).toHaveLength(2));
  expect(metadata).toEqual([
    { language: 'pl', label: 'Dub', multilingual: false },
    { language: 'pl', label: 'Again', multilingual: true },
  ]);
});

it('pending row action makes the visible upload switch read-only without dropping focus', async () => {
  const user = userEvent.setup();
  let finish: ((code: null) => void) | undefined;
  renderView(
    [embedded],
    actions({
      rename: async () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    }).value,
  );
  const upload = screen.getByRole('switch', { name: 'Multiple languages' });
  await user.click(screen.getByRole('switch', { name: /Multiple languages in track/ }));
  upload.focus();
  expect(upload.getAttribute('aria-readonly')).toBe('true');
  expect(upload.getAttribute('aria-disabled')).toBe('true');
  await user.keyboard(' ');
  await user.click(upload);
  expect(upload).toHaveProperty('checked', false);
  expect(document.activeElement).toBe(upload);
  if (!finish) throw new Error('rename not started');
  finish(null);
  await waitFor(() => expect(upload.getAttribute('aria-disabled')).toBe('false'));
});
