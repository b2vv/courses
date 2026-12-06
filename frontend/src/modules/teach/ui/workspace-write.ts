export type WorkspaceWrite = <T>(
  origin: HTMLLIElement | null,
  kind: 'report' | 'block' | 'unblock' | 'authorBlock' | 'authorUnblock' | 'dismiss' | 'remove',
  name: string,
  action: (beforeRefresh: () => void) => T | Promise<T>,
) => Promise<T>;

export const runLocalWrite: WorkspaceWrite = async (_origin, _kind, _name, action) =>
  action(() => {});
