import { expect, test } from '@rstest/core';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { createI18n, I18nProvider } from '../../../app/providers/i18n';
import type { DiscussionComment, DiscussionPage } from '../domain/discussion';
import { DiscussionPanel } from './DiscussionPanel';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const rootComment = {
  id: '40000000-0000-4000-8000-000000000001',
  author: { displayName: 'Ada' },
  body: 'Watch this part',
  positionMs: 12_345,
  createdAt: '2026-09-28T10:00:00Z',
  editedAt: null,
  removed: false,
  canEdit: false,
  canRemove: false,
};
const page: DiscussionPage = {
  threads: [{ root: rootComment, replies: [] }],
  nextCursor: null,
};

type PanelProps = Parameters<typeof DiscussionPanel>[0];

function renderPanel(overrides: Partial<PanelProps> = {}, withSeek = true) {
  return render(
    <I18nProvider instance={createI18n('en')}>
      <DiscussionPanel
        page={page}
        isLoading={false}
        onRetry={() => undefined}
        positionMs={9_876}
        {...(withSeek ? { onSeek: () => undefined } : {})}
        onPublish={async () => rootComment}
        onUpdate={async () => rootComment}
        onRemove={async () => undefined}
        {...overrides}
      />
    </I18nProvider>,
  );
}

test('timestamp is a seek button and server capabilities control edit/remove actions', async () => {
  const seeks: number[] = [];
  renderPanel({ onSeek: (positionMs) => seeks.push(positionMs) });
  await userEvent.click(screen.getByRole('button', { name: 'Go to 0:12' }));
  expect(seeks).toEqual([12_345]);
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
});

test('timestamp stays readable text when seeking is unavailable', () => {
  renderPanel({}, false);
  const timestamp = screen.getByText('0:12');
  expect(timestamp.tagName).toBe('TIME');
  expect(timestamp.getAttribute('datetime')).toBe('PT12.345S');
  expect(screen.queryByRole('button', { name: 'Go to 0:12' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add moment 0:09' })).toBeNull();
});

test('current moment button uses the player position', async () => {
  renderPanel();
  await userEvent.click(screen.getByRole('button', { name: 'Add moment 0:09' }));
  expect(screen.getByText('Moment 0:09')).toBeTruthy();
  const remove = screen.getByRole('button', { name: 'Remove moment' });
  expect(document.activeElement).toBe(remove);
  await userEvent.click(remove);
  expect(screen.queryByText('Moment 0:09')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add moment 0:09' }));
});

test('K16 scopes the loading status to the discussion panel', () => {
  renderPanel({ isLoading: true });
  const panel = screen.getByRole('region', { name: 'Discussion' });
  expect(within(panel).getByRole('status').textContent).toBe('Loading discussion…');
});

test('K16 renders an empty discussion state', () => {
  renderPanel({ page: { threads: [], nextCursor: null } });
  const panel = screen.getByRole('region', { name: 'Discussion' });
  expect(within(panel).getByText('No comments yet.')).toBeTruthy();
});

test('K16 retries a discussion load error from inside the panel', async () => {
  let retries = 0;
  renderPanel({
    page: undefined,
    error: 'dependency_unavailable',
    onRetry: () => {
      retries += 1;
    },
  });
  const panel = screen.getByRole('region', { name: 'Discussion' });
  expect(within(panel).getByRole('alert').textContent).toContain(
    'The service is unavailable. Try again.',
  );
  await userEvent.click(within(panel).getByRole('button', { name: 'Try again' }));
  expect(retries).toBe(1);
});

test('K16 posts a reply with the root parent and no position', async () => {
  const published: unknown[] = [];
  renderPanel({
    onPublish: async (input) => {
      published.push(input);
      return rootComment;
    },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Reply' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'Reply' }), 'A reply');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(published).toEqual([{ body: 'A reply', parentId: page.threads[0]?.root.id }]);
});

test('a reply card cannot start another reply thread', () => {
  const reply = {
    ...rootComment,
    id: '40000000-0000-4000-8000-000000000002',
    body: 'Nested reply',
  };
  renderPanel({
    page: { threads: [{ root: rootComment, replies: [reply] }], nextCursor: null },
  });
  const replyBody = screen.getByText('Nested reply');
  const replyCard = replyBody.closest('article');
  if (replyCard === null) throw new Error('Reply fixture is not inside a comment card');
  expect(within(replyCard).queryByRole('button', { name: 'Reply' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Reply' })).toBeTruthy();
});

test('K16 renders a removed comment without text or comment actions', () => {
  const removed = {
    ...rootComment,
    body: null,
    removed: true,
    canEdit: true,
    canRemove: true,
  };
  renderPanel({ page: { threads: [{ root: removed, replies: [] }], nextCursor: null } });
  const panel = screen.getByRole('region', { name: 'Discussion' });
  const comment = within(panel).getByText('Comment removed').closest('article');
  expect(comment).toBeTruthy();
  expect(within(comment as HTMLElement).queryByRole('button', { name: 'Reply' })).toBeNull();
  expect(within(comment as HTMLElement).queryByRole('button', { name: 'Edit' })).toBeNull();
  expect(within(comment as HTMLElement).queryByRole('button', { name: 'Delete' })).toBeNull();
  expect(within(comment as HTMLElement).queryByText('Watch this part')).toBeNull();
  expect(within(comment as HTMLElement).queryByText('0:12')).toBeNull();
});

test('K16 uses the former participant label when the author was deleted', () => {
  renderPanel({
    page: {
      threads: [{ root: { ...rootComment, author: { displayName: null } }, replies: [] }],
      nextCursor: null,
    },
  });
  expect(screen.getByText('Former participant')).toBeTruthy();
});

test('K16 marks an edited comment', () => {
  renderPanel({
    page: {
      threads: [
        {
          root: { ...rootComment, editedAt: '2026-09-28T11:00:00Z' },
          replies: [],
        },
      ],
      nextCursor: null,
    },
  });
  expect(screen.getByText('edited')).toBeTruthy();
});

test('K16 shows more only when the server gives a cursor and loads the next page', async () => {
  let loads = 0;
  const firstRender = renderPanel({
    page: { ...page, nextCursor: 'next-page' },
    onLoadMore: () => {
      loads += 1;
    },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
  expect(loads).toBe(1);

  firstRender.unmount();
  renderPanel({ page });
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
});

test('K16 translates mutation errors by their named code', () => {
  const panel = renderPanel({ page: undefined, error: 'comment_thread_full' });
  expect(
    within(panel.getByRole('region', { name: 'Discussion' })).getByRole('alert').textContent,
  ).toContain('This thread has reached its reply limit.');
});

test('W03 reports a student comment, shows success, and hides report on own or removed comments', async () => {
  let reports = 0;
  renderPanel({
    onReport: async () => {
      reports += 1;
    },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Report' }));
  expect(reports).toBe(1);
  expect(screen.getByRole('button', { name: 'Reported' })).toBeTruthy();

  const own = { ...rootComment, canEdit: true };
  renderPanel({
    page: { threads: [{ root: own, replies: [] }], nextCursor: null },
    onReport: async () => undefined,
  });
  expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
  const removed = { ...rootComment, body: null, removed: true };
  renderPanel({
    page: { threads: [{ root: removed, replies: [] }], nextCursor: null },
    onReport: async () => undefined,
  });
  expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
});

test('W03 shows an error when reporting fails', async () => {
  renderPanel({
    onReport: async () => {
      throw new Error('report failed');
    },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Report' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('Could not report this comment');
});

for (const [code, message] of [
  ['enrollment_required', 'Enroll in this course to comment or report comments.'],
  [
    'enrollment_blocked',
    'You are blocked in this course — commenting and reporting comments are unavailable.',
  ],
] as const) {
  test(`shows the ${code} comment message`, () => {
    renderPanel({ page: undefined, error: code });
    expect(screen.getByRole('alert').textContent).toContain(message);
  });
  test(`shows the ${code} report message without claiming success`, async () => {
    renderPanel({
      onReport: async () => {
        throw new Error(code);
      },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.queryByRole('button', { name: 'Reported' })).toBeNull();
  });
}

test('LD-11 the root composer is read-only during one write and preserves text and moment on refusal', async () => {
  const saved = deferred<DiscussionComment>();
  const inputs: unknown[] = [];
  renderPanel({
    onPublish: (input) => {
      inputs.push(input);
      return saved.promise;
    },
  });
  const user = userEvent.setup();
  const field = screen.getByRole('textbox', { name: 'Comment' });
  await user.type(field, 'First{Enter}Second');
  expect(inputs).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Add moment 0:09' }));
  const button = screen.getByRole('button', { name: 'Publish' });
  const form = button.closest('form');
  if (form === null) throw new Error('Missing form');
  // Raise both submissions before React can publish the new disabled state.
  act(() => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  expect(inputs).toEqual([{ body: 'First\nSecond', positionMs: 9876 }]);
  expect(field.getAttribute('readonly')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Remove moment' }).getAttribute('aria-disabled')).toBe(
    'true',
  );
  await act(async () => saved.reject(new Error('enrollment_blocked')));
  expect(screen.getByRole('alert').textContent).toContain('You are blocked in this course');
  if (!(field instanceof HTMLTextAreaElement)) throw new Error('Comment field is missing');
  expect(field.value).toBe('First\nSecond');
  expect(screen.getByText('Moment 0:09')).toBeTruthy();
  expect(screen.getByText('Watch this part')).toBeTruthy();
});

test.each(['comment_body_invalid', 'dependency_unavailable'])(
  'LD-11 root write failure %s keeps cached rows and the draft',
  async (code) => {
    renderPanel({
      onPublish: async () => {
        throw new Error(code);
      },
    });
    const user = userEvent.setup();
    await user.type(screen.getByRole('textbox'), 'Keep this');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByDisplayValue('Keep this')).toBeTruthy();
    expect(screen.getByText('Watch this part')).toBeTruthy();
  },
);

test('LD-12 an edit closes independently, retains an open reply, and focuses Edit', async () => {
  const own = { ...rootComment, canEdit: true, canRemove: true };
  const order: string[] = [];
  renderPanel({
    page: { threads: [{ root: own, replies: [] }], nextCursor: null },
    onUpdate: async (_id, body) => {
      order.push(body);
      return { ...own, body };
    },
    onPublish: async () => {
      throw new Error('comment_thread_full');
    },
  });
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Reply' }));
  await user.type(screen.getByRole('textbox', { name: 'Reply' }), 'My draft reply');
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  const editor = screen.getByDisplayValue('Watch this part');
  await user.clear(editor);
  await user.type(editor, 'Edited body');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(order).toEqual(['Edited body']);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit' }));
  expect(screen.getByDisplayValue('My draft reply')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Send' }));
  expect((await screen.findByRole('alert')).textContent).toContain('reply limit');
  expect(screen.getByDisplayValue('My draft reply')).toBeTruthy();
});

test('LD-12 cancel restores Delete focus and a failed DELETE leaves the card and confirmation', async () => {
  const own = { ...rootComment, canEdit: true, canRemove: true };
  let calls = 0;
  renderPanel({
    page: { threads: [{ root: own, replies: [] }], nextCursor: null },
    onRemove: async () => {
      calls += 1;
      throw new Error('dependency_unavailable');
    },
  });
  const user = userEvent.setup();
  const button = () => screen.getByRole('button', { name: 'Delete' });
  await user.click(button());
  const dialog = () => screen.getByRole('dialog', { name: 'Delete this comment?' });
  const cancel = within(dialog()).getByRole('button', { name: 'Cancel' });
  await waitFor(() => expect(document.activeElement).toBe(cancel));
  await user.click(cancel);
  await waitFor(() => expect(document.activeElement).toBe(button()));
  expect(calls).toBe(0);
  await user.click(button());
  await user.click(within(dialog()).getByRole('button', { name: 'Delete' }));
  expect(calls).toBe(1);
  expect((await within(dialog()).findByRole('alert')).textContent).toBe(
    'The service is unavailable. Try again.',
  );
  expect(screen.getByText('Watch this part')).toBeTruthy();
  expect(dialog()).toBeTruthy();
});

test.each(['tombstone', 'next comment', 'heading'] as const)(
  'LD-12 confirmed DELETE moves focus to the %s',
  async (destination) => {
    const own = { ...rootComment, canEdit: true, canRemove: true };
    const next = { ...rootComment, id: 'next', body: 'Next comment' };
    const otherThreads = destination === 'heading' ? [] : [{ root: next, replies: [] }];
    const refresh = deferred<void>();

    function Panel() {
      const [acknowledged, setAcknowledged] = useState(false);
      const [refreshed, setRefreshed] = useState(false);
      const threads = refreshed
        ? destination === 'tombstone'
          ? [{ root: { ...own, removed: true }, replies: [] }, ...otherThreads]
          : otherThreads
        : [{ root: own, replies: [] }, ...otherThreads];
      return (
        <DiscussionPanel
          page={{ threads, nextCursor: null }}
          isLoading={false}
          onRetry={() => undefined}
          positionMs={0}
          onPublish={async () => rootComment}
          onUpdate={async () => rootComment}
          isCommentRemoved={(id) => acknowledged && id === own.id}
          isRefreshing={acknowledged && !refreshed}
          onRemove={async () => {
            setAcknowledged(true);
            await refresh.promise;
            setRefreshed(true);
          }}
        />
      );
    }

    render(
      <I18nProvider instance={createI18n('en')}>
        <Panel />
      </I18nProvider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this comment?' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete' });
    await user.click(confirm);
    expect(screen.getByText('Comment removed')).toBeTruthy();
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(confirm);
    await act(async () => refresh.resolve());
    expect(screen.queryByRole('dialog')).toBeNull();
    const target =
      destination === 'heading'
        ? screen.getByRole('heading', { name: 'Discussion' })
        : screen
            .getByText(destination === 'tombstone' ? 'Comment removed' : 'Next comment')
            .closest('article');
    await waitFor(() => expect(document.activeElement === target).toBe(true));
  },
);

test('LD-13 displays the date in the selected locale', () => {
  render(
    <I18nProvider instance={createI18n('uk')}>
      <DiscussionPanel
        page={page}
        isLoading={false}
        onRetry={() => {}}
        positionMs={0}
        onPublish={async () => rootComment}
        onUpdate={async () => rootComment}
        onRemove={async () => {}}
      />
    </I18nProvider>,
  );
  expect(
    screen.getByText(
      new Intl.DateTimeFormat('uk', { dateStyle: 'medium' }).format(
        new Date(rootComment.createdAt),
      ),
    ),
  ).toBeTruthy();
});

test('LD-12 a successful reply focuses the parent card when Reply disappears', async () => {
  const removed = { ...rootComment, removed: true, body: null };
  const reply = { ...rootComment, id: 'reply', body: 'Reply on tombstone' };
  function Fixture() {
    const [discussion, setDiscussion] = useState(page);
    return (
      <DiscussionPanel
        page={discussion}
        isLoading={false}
        onRetry={() => {}}
        positionMs={0}
        onPublish={async () => {
          setDiscussion({ threads: [{ root: removed, replies: [reply] }], nextCursor: null });
          return reply;
        }}
        onUpdate={async () => rootComment}
        onRemove={async () => {}}
      />
    );
  }
  render(
    <I18nProvider instance={createI18n('en')}>
      <Fixture />
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Reply' }));
  await user.type(screen.getByRole('textbox', { name: 'Reply' }), 'Reply on tombstone');
  await user.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByText(reply.body)).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByText('Comment removed').closest('article'));
});

test.each([true, false])(
  'LD-F editing a reply removed by refresh restores focus (parent remains: %s)',
  async (parentRemains) => {
    const reply = { ...rootComment, id: 'reply', body: 'Editable reply', canEdit: true };
    const refresh = deferred<void>();
    function Fixture() {
      const [discussion, setDiscussion] = useState<DiscussionPage>({
        threads: [{ root: rootComment, replies: [reply] }],
        nextCursor: null,
      });
      return (
        <DiscussionPanel
          page={discussion}
          isLoading={false}
          onRetry={() => {}}
          positionMs={0}
          onPublish={async () => rootComment}
          onUpdate={async (_id, body) => {
            await refresh.promise;
            setDiscussion(parentRemains ? page : { threads: [], nextCursor: null });
            return { ...reply, body };
          }}
          onRemove={async () => {}}
        />
      );
    }
    render(
      <I18nProvider instance={createI18n('en')}>
        <Fixture />
      </I18nProvider>,
    );
    const human = userEvent.setup();
    await human.click(screen.getByRole('button', { name: 'Edit' }));
    const editor = screen.getByDisplayValue(reply.body);
    await human.clear(editor);
    await human.type(editor, 'Edited reply');
    const save = screen.getByRole('button', { name: 'Save' });
    await human.click(save);
    expect(document.activeElement).toBe(save);
    await act(async () => refresh.resolve());
    const target = parentRemains
      ? screen.getByText(rootComment.body).closest('article')
      : screen.getByRole('heading', { name: 'Discussion' });
    expect(screen.queryByDisplayValue('Edited reply')).toBeNull();
    expect(document.activeElement).toBe(target);
  },
);

test('LD-F publishes without moving focus after the viewer leaves the discussion', async () => {
  const published = { ...rootComment, id: 'new', body: 'New thread' };
  const write = deferred<DiscussionComment>();
  function Fixture() {
    const [discussion, setDiscussion] = useState(page);
    return (
      <>
        <button type="button">Outside discussion</button>
        <DiscussionPanel
          page={discussion}
          isLoading={false}
          onRetry={() => {}}
          positionMs={0}
          onPublish={async () => {
            const comment = await write.promise;
            setDiscussion({ threads: [{ root: comment, replies: [] }], nextCursor: null });
            return comment;
          }}
          onUpdate={async () => rootComment}
          onRemove={async () => {}}
        />
      </>
    );
  }
  render(
    <I18nProvider instance={createI18n('en')}>
      <Fixture />
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox'), 'New thread');
  await user.click(screen.getByRole('button', { name: 'Publish' }));
  const outside = screen.getByRole('button', { name: 'Outside discussion' });
  await user.click(outside);
  await act(async () => write.resolve(published));
  expect(screen.getByText('New thread')).toBeTruthy();
  expect(document.activeElement).toBe(outside);
});
