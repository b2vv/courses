export type WriteKind =
  | 'report'
  | 'block'
  | 'unblock'
  | 'authorBlock'
  | 'authorUnblock'
  | 'dismiss'
  | 'remove';

export type WorkspaceWrite = (
  target: string,
  kind: WriteKind,
  name: string,
  origin: Element | null,
  action: () => unknown | Promise<unknown>,
  row?: HTMLLIElement | null,
) => Promise<void | false>;

export function writeFamily(kind: WriteKind) {
  if (kind === 'unblock') return 'block';
  if (kind === 'authorUnblock') return 'authorBlock';
  if (kind === 'remove') return 'dismiss';
  return kind;
}

export const runLocalWrite: WorkspaceWrite = async (_target, _kind, _name, _origin, action) => {
  await action();
};
