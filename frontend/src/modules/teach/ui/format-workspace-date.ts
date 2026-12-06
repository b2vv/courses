import { formatLocale } from '../../../app/providers/format-locale';

export function formatWorkspaceDate(value: string, language: string | undefined): string {
  return new Date(value).toLocaleString(formatLocale(language), {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
