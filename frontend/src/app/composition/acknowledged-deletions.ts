import { hashKey, type QueryClient } from '@tanstack/react-query';

export function createAcknowledgedDeletions(client: QueryClient) {
  let sequence = 0;
  let revision = 0;
  const fetchStarts = new Map<string, number>();
  const deletions = new Map<string, Map<string, number>>();
  const listeners = new Set<() => void>();

  const notify = () => {
    revision += 1;
    listeners.forEach((listener) => listener());
  };

  client.getQueryCache().subscribe((event) => {
    const { queryKey, queryHash } = event.query;
    if (
      queryKey.length !== 4 ||
      queryKey[0] !== 'learn' ||
      (queryKey[1] !== 'discussion' && queryKey[1] !== 'review')
    ) {
      return;
    }
    if (event.type === 'removed') fetchStarts.delete(queryHash);
    if (event.type !== 'updated') return;
    if (event.action.type === 'fetch') fetchStarts.set(queryHash, ++sequence);
    if (event.action.type !== 'success' || event.action.manual) return;
    const serverReadSeq = fetchStarts.get(queryHash) ?? 0;
    const key = hashKey(queryKey);
    const entries = deletions.get(key);
    if (entries === undefined) return;
    let changed = false;
    for (const [id, ackSeq] of entries) {
      if (serverReadSeq <= ackSeq) continue;
      entries.delete(id);
      changed = true;
    }
    if (entries.size === 0) deletions.delete(key);
    // Query delivers its observer update and this cache event in the same notification batch.
    if (changed) notify();
  });

  return {
    acknowledge(queryKey: readonly unknown[], id: string) {
      const key = hashKey(queryKey);
      const entries = deletions.get(key) ?? new Map<string, number>();
      entries.set(id, ++sequence);
      deletions.set(key, entries);
      notify();
    },
    has(queryKey: readonly unknown[], id: string) {
      return deletions.get(hashKey(queryKey))?.has(id) ?? false;
    },
    getSnapshot: () => revision,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type AcknowledgedDeletions = ReturnType<typeof createAcknowledgedDeletions>;
