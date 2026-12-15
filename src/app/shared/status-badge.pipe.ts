import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a stored ISO timestamp into a friendly, short date-time string
 * ("today, 14:05", "12 Sep, 09:30"). Used as `{{ value | friendlyDate }}` so
 * the templates stay free of formatting logic.
 */
@Pipe({ name: 'friendlyDate' })
export class FriendlyDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    const now = new Date();
    const sameDay = date.toDateString() === now.toDateString();
    const yesterday = new Date(now.getTime() - 86_400_000).toDateString() === date.toDateString();

    const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (sameDay) return `today, ${time}`;
    if (yesterday) return `yesterday, ${time}`;

    return `${date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
    })}, ${time}`;
  }
}
