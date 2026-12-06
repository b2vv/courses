import {
  openConfirmationWithKeyboard,
  pressConfirmWithKeyboard,
} from '../../../test/confirm-action';
import { useState } from 'react';
import { describe, expect, it } from '@rstest/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { createI18n, I18nProvider } from '../../../app/providers/i18n';
import type { DraftErrorCode, DraftSegment, LessonDraft } from '../domain/draft';
import { LessonDraftField, type LessonDraftFieldActions } from './LessonDraftField';

const lessonId = '20000000-0000-4000-8000-000000000001';

function draftActions(overrides: Partial<LessonDraftFieldActions> = {}): LessonDraftFieldActions {
  return {
    regenerate: async () => null,
    ...overrides,
  };
}

function draft(state: LessonDraft['state'], overrides: Partial<LessonDraft> = {}): LessonDraft {
  return {
    lessonId,
    trackLanguage: 'uk',
    trackMultilingual: false,
    trackId: state === null ? null : '60000000-0000-4000-8000-000000000001',
    state,
    language: null,
    failure: null,
    stale: false,
    updatedAt: new Date().toISOString(),
    assetId: null,
    generation: null,
    segments: [],
    ...overrides,
  };
}

function segments(count: number): DraftSegment[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `seg-${i}`,
    startMs: i * 1000,
    endMs: (i + 1) * 1000,
    text: `Segment ${i}`,
  }));
}

function renderField(
  fieldDraft: LessonDraft | undefined,
  fieldActions: LessonDraftFieldActions = draftActions(),
  options: {
    isLoading?: boolean;
    onLoadDraft?: (segs: readonly DraftSegment[], lang: string) => void;
  } = {},
) {
  const hookDraft = fieldDraft;
  const hookLoading = options.isLoading ?? false;
  return render(
    <I18nProvider instance={createI18n('en')}>
      <main>
        <LessonDraftField
          lessonId={lessonId}
          useLessonDraft={() => ({ data: hookDraft, isLoading: hookLoading })}
          actions={fieldActions}
          {...(options.onLoadDraft === undefined ? {} : { onLoadDraft: options.onLoadDraft })}
        />
      </main>
    </I18nProvider>,
  );
}

async function confirmRegenerate(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Regenerate transcript' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Regenerate transcript' }));
  return dialog;
}

describe('lesson draft field', () => {
  it('renders nothing while loading', () => {
    const { container } = renderField(undefined, draftActions(), { isLoading: true });
    expect(container.querySelector('.admin-draft-field')).toBeNull();
  });

  it('disables generate when no draft exists and passes axe', async () => {
    const { container } = renderField(draft(null));
    expect(
      screen.getByRole('button', { name: 'Generate transcript' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.queryByRole('button', { name: 'Regenerate transcript' })).toBeNull();
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it('shows regenerate button when a draft exists', () => {
    renderField(draft('ready', { segments: segments(2), language: 'en' }));
    expect(screen.getByRole('button', { name: 'Regenerate transcript' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Generate transcript' })).toBeNull();
  });

  it('shows indeterminate progress bar while running', () => {
    renderField(draft('running'));
    expect(screen.getByRole('progressbar', { name: 'Recognizing speech' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Generate transcript' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Regenerate transcript' })).toBeNull();
  });

  it('shows indeterminate progress bar while pending', () => {
    renderField(draft('pending'));
    expect(screen.getByRole('progressbar', { name: 'Recognizing speech' })).toBeTruthy();
  });

  it('shows state message for each state', () => {
    const { rerender } = renderField(draft('pending'));
    expect(screen.getByText('Queued for recognition')).toBeTruthy();

    rerender(
      <I18nProvider instance={createI18n('en')}>
        <main>
          <LessonDraftField
            lessonId={lessonId}
            useLessonDraft={() => ({ data: draft('running'), isLoading: false })}
            actions={draftActions()}
          />
        </main>
      </I18nProvider>,
    );
    expect(screen.getByText('Recognizing speech…')).toBeTruthy();
  });

  it('shows ready state and load-draft button when segments exist', () => {
    const loadDraft = () => {};
    renderField(draft('ready', { segments: segments(3), language: 'uk' }), draftActions(), {
      onLoadDraft: loadDraft,
    });
    expect(screen.getByText('Draft ready')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Load draft into editor' })).toBeTruthy();
  });

  it('hides load-draft button when no onLoadDraft callback', () => {
    renderField(draft('ready', { segments: segments(1), language: 'uk' }));
    expect(screen.queryByRole('button', { name: 'Load draft into editor' })).toBeNull();
  });

  it('calls onLoadDraft with segments and language when load-draft button is pressed', async () => {
    const user = userEvent.setup();
    const segs = segments(2);
    let receivedSegments: readonly DraftSegment[] = [];
    let receivedLanguage = '';
    renderField(draft('ready', { segments: segs, language: 'en' }), draftActions(), {
      onLoadDraft: (s, l) => {
        receivedSegments = s;
        receivedLanguage = l;
      },
    });

    await user.click(screen.getByRole('button', { name: 'Load draft into editor' }));
    expect(receivedSegments).toEqual(segs);
    expect(receivedLanguage).toBe('en');
  });

  it('shows failed state with named failure reason', () => {
    renderField(draft('failed', { failure: 'model_error' }));
    expect(screen.getByText('Recognition failed: model_error.')).toBeTruthy();
  });

  it('shows generic failed state when no failure reason', () => {
    renderField(draft('failed'));
    expect(screen.getByText('Recognition failed')).toBeTruthy();
  });

  it('shows no_speech state', () => {
    renderField(draft('no_speech'));
    expect(screen.getByText('No speech detected in the video')).toBeTruthy();
  });

  it('C06 shows stale indicator when draft.stale is true', () => {
    renderField(draft('ready', { stale: true, segments: segments(1), language: 'uk' }));
    expect(
      screen.getByText(
        'The draft was recognized for another track language or mode — press Regenerate',
      ),
    ).toBeTruthy();
  });

  it('hides stale indicator when draft.stale is false', () => {
    renderField(draft('ready', { stale: false, segments: segments(1), language: 'uk' }));
    expect(
      screen.queryByText(
        'The draft was recognized for another track language or mode — press Regenerate',
      ),
    ).toBeNull();
  });

  it('regenerates the shown track without a language Select', async () => {
    const user = userEvent.setup();
    const calls: string[][] = [];
    const shown = draft('ready');
    renderField(
      shown,
      draftActions({
        regenerate: async (id, trackId) => {
          calls.push([id, trackId]);
          return null;
        },
      }),
    );
    expect(screen.queryByRole('button', { name: /Recognition language/i })).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    await confirmRegenerate(user);
    await waitFor(() => expect(calls).toEqual([[lessonId, shown.trackId]]));
  });

  it('does not regenerate a track without a draft', async () => {
    const user = userEvent.setup();
    let calls = 0;
    renderField(
      draft(null),
      draftActions({
        regenerate: async () => {
          calls++;
          return null;
        },
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Generate transcript' }));
    expect(calls).toBe(0);
  });

  it('shows action error from regenerate and clears it on retry', async () => {
    const user = userEvent.setup();
    let calls = 0;
    renderField(
      draft('ready'),
      draftActions({
        regenerate: async () => {
          calls++;
          return calls === 1 ? ('already_running' as DraftErrorCode) : null;
        },
      }),
    );

    await confirmRegenerate(user);
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Recognition is already running for this lesson.',
      ),
    );

    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Regenerate transcript' }),
    );
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('shows dependency_unavailable when regenerate throws', async () => {
    const user = userEvent.setup();
    renderField(
      draft('ready'),
      draftActions({
        regenerate: async () => {
          throw new Error('network error');
        },
      }),
    );

    await confirmRegenerate(user);
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Recognition service is temporarily unavailable. Try again later.',
      ),
    );
  });

  it('sets data-draft-state attribute on state output', () => {
    renderField(draft('ready', { segments: segments(1), language: 'uk' }));
    const output = screen.getByText('Draft ready');
    expect(output.getAttribute('data-draft-state')).toBe('ready');
  });
});

it('GAP a missing shown track reports not found after Regenerate', async () => {
  renderField(draft('ready'), draftActions({ regenerate: async () => 'track_not_found' }));
  await confirmRegenerate(userEvent.setup());
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Save the course and upload a video before generating.',
  );
});

it('S4d cancels replacement and focuses the draft heading when recognition begins', async () => {
  const user = userEvent.setup();
  let calls = 0;
  function DraftField() {
    const [current, setDraft] = useState(draft('ready'));
    return (
      <LessonDraftField
        lessonId={lessonId}
        useLessonDraft={() => ({ data: current, isLoading: false })}
        actions={draftActions({
          regenerate: async () => {
            calls++;
            setDraft(draft('pending'));
            return null;
          },
        })}
      />
    );
  }
  render(
    <I18nProvider instance={createI18n('en')}>
      <DraftField />
    </I18nProvider>,
  );
  const trigger = screen.getByRole('button', { name: 'Regenerate transcript' });
  await openConfirmationWithKeyboard(user, trigger, 'Cancel');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(calls).toBe(0);
  const dialog = await openConfirmationWithKeyboard(user, trigger, 'Cancel');
  await pressConfirmWithKeyboard(
    user,
    dialog.getByRole('button', { name: 'Regenerate transcript' }),
  );
  expect(calls).toBe(1);
  expect(screen.getByText('Queued for recognition')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Regenerate transcript' })).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading')));
});

it('S4d first generation for a known track starts directly', async () => {
  const user = userEvent.setup();
  const calls: string[] = [];
  renderField(
    draft(null, { trackId: 'known-track' }),
    draftActions({
      regenerate: async (_lesson, trackId) => {
        calls.push(trackId);
        return null;
      },
    }),
  );
  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Generate transcript' }));
  await user.keyboard('{Enter}');
  expect(calls).toEqual(['known-track']);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('S4d keeps an already-running error inside the dialog after the query shows pending', async () => {
  const user = userEvent.setup();
  let calls = 0;
  function DraftField() {
    const [current, setDraft] = useState(draft('ready'));
    return (
      <LessonDraftField
        lessonId={lessonId}
        useLessonDraft={() => ({ data: current, isLoading: false })}
        actions={draftActions({
          regenerate: async () => {
            calls++;
            setDraft(draft('pending'));
            return 'already_running';
          },
        })}
      />
    );
  }
  render(
    <I18nProvider instance={createI18n('en')}>
      <DraftField />
    </I18nProvider>,
  );
  const trigger = screen.getByRole('button', { name: 'Regenerate transcript' });
  const dialog = await openConfirmationWithKeyboard(user, trigger, 'Cancel');
  const confirm = dialog.getByRole('button', { name: 'Regenerate transcript' });
  await pressConfirmWithKeyboard(user, confirm);
  expect((await dialog.findByRole('alert')).textContent).toContain(
    'Recognition is already running for this lesson.',
  );
  expect(trigger.isConnected).toBe(false);
  expect(confirm.getAttribute('aria-disabled')).toBe('true');
  expect(document.activeElement).toBe(confirm);
  await user.keyboard('{Enter}');
  expect(calls).toBe(1);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading')));
});
