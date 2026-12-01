import { afterAll, beforeAll, expect, test } from '@rstest/core';
import { onlineManager, QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { apiOrigin } from '../../adapters/api/api-origin';
import { createApiDiscussionRepository } from '../../modules/discussion';
import { createAcknowledgedDeletions } from './acknowledged-deletions';
import { createDiscussionQueries } from './discussion-queries';

const lessonId = '30000000-0000-4000-8000-000000000001';
const commentId = '40000000-0000-4000-8000-000000000001';
const route = `${apiOrigin()}/api/v1/learn/lessons/${lessonId}/comments`;
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

test('LD-W sends each offline write once, rejects it, and never queues it for reconnect', async () => {
  const client = new QueryClient();
  const deletionOverlay = createAcknowledgedDeletions(client);
  const queries = createDiscussionQueries(createApiDiscussionRepository());
  const viewer = { lessonId, viewerId: 'viewer-a' };
  const commentUrl = `${apiOrigin()}/api/v1/learn/comments/${commentId}`;
  const sent: string[] = [];
  const offline = ({ request }: { request: Request }) => {
    sent.push(request.method);
    return HttpResponse.error();
  };
  server.use(
    http.post(route, offline),
    http.patch(commentUrl, offline),
    http.delete(commentUrl, offline),
    http.post(`${commentUrl}/reports`, offline),
  );
  const cache = client.getMutationCache();
  client.mount();
  onlineManager.setOnline(false);
  try {
    const publish = cache.build(client, queries.publish(client));
    const patch = cache.build(client, queries.update(client, commentId));
    const remove = cache.build(client, queries.remove(client, deletionOverlay, commentId));
    const report = cache.build(client, queries.report(client));
    await expect(publish.execute({ ...viewer, input: { body: 'draft' } })).rejects.toThrow(
      'dependency_unavailable',
    );
    await expect(patch.execute({ ...viewer, input: { commentId, body: 'edit' } })).rejects.toThrow(
      'dependency_unavailable',
    );
    await expect(remove.execute(viewer)).rejects.toThrow('dependency_unavailable');
    await expect(report.execute({ ...viewer, commentId })).rejects.toThrow(
      'dependency_unavailable',
    );
    expect(cache.getAll().map(({ state }) => [state.status, state.isPaused])).toEqual([
      ['error', false],
      ['error', false],
      ['error', false],
      ['error', false],
    ]);
    expect(sent).toEqual(['POST', 'PATCH', 'DELETE', 'POST']);
    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    expect(sent).toEqual(['POST', 'PATCH', 'DELETE', 'POST']);
  } finally {
    onlineManager.setOnline(true);
    client.unmount();
    client.clear();
  }
});
