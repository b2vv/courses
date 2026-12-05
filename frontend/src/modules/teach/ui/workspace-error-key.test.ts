import { expect, test } from '@rstest/core';
import { en } from '../../../app/providers/locales/en';
import { uk } from '../../../app/providers/locales/uk';
import { workspaceErrorKey } from './workspace-error-key';

test.each([
  ['course_forbidden', 'comments', 'course_forbidden'],
  ['course_not_found', 'queue', 'course_not_found'],
  ['authentication_required', 'load', 'authentication_required'],
  ['comment_not_found', 'action', 'comment_not_found'],
  ['comment_forbidden', 'action', 'comment_forbidden'],
  ['review_not_found', 'action', 'review_not_found'],
  ['review_moderation_forbidden', 'action', 'review_moderation_forbidden'],
  ['request_timeout', 'comments', 'request_timeout'],
  ['request_cancelled', 'queue', 'request_cancelled'],
  ['dependency_unavailable', 'comments', 'dependency_unavailable'],
  ['invalid_request', 'action', 'action'],
  ['invalid_response', 'queue', 'queue'],
  [undefined, 'comments', 'comments'],
  [undefined, 'load', 'load'],
] as const)('maps %s in %s to localized workspace copy', (code, fallback, message) => {
  expect(workspaceErrorKey(code, fallback)).toBe(`teach.workspace.errors.${message}`);
  const ukrainian = uk.translation.teach.workspace.errors[message];
  const english = en.translation.teach.workspace.errors[message];
  expect(ukrainian.trim()).not.toBe('');
  expect(english.trim()).not.toBe('');
  expect(english).not.toBe(ukrainian);
});
