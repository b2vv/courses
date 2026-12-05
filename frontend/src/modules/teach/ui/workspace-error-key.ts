import type { TeachErrorCode } from '../domain/teach';

export function workspaceErrorKey(
  code: TeachErrorCode | undefined,
  fallback: 'load' | 'comments' | 'queue' | 'action',
) {
  switch (code) {
    case 'authentication_required':
    case 'course_forbidden':
    case 'course_not_found':
    case 'comment_forbidden':
    case 'comment_not_found':
    case 'review_moderation_forbidden':
    case 'review_not_found':
    case 'request_timeout':
    case 'request_cancelled':
    case 'dependency_unavailable':
      return `teach.workspace.errors.${code}` as const;
    default:
      return `teach.workspace.errors.${fallback}` as const;
  }
}
