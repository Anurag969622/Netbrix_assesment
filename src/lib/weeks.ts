import type { TimesheetEntry, WeekGroup } from '../types';
import { formatDateParts, formatDayMonth, parseDateParts } from './time';

function addDaysUtc(year: number, month: number, day: number, deltaDays: number): string {
  // Date.UTC avoids local timezone and DST shifts when stepping across calendar days.
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateParts(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate()
  );
}

export function getWeekStart(date: string): string {
  const parts = parseDateParts(date);
  if (!parts) {
    throw new Error(`Invalid date "${date}": expected valid YYYY-MM-DD.`);
  }

  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const dayOfWeek = utcDate.getUTCDay(); // 0 = Sunday .. 6 = Saturday
  const daysSinceMonday = (dayOfWeek + 6) % 7;

  return addDaysUtc(parts.year, parts.month, parts.day, -daysSinceMonday);
}

export function getWeekEnd(weekStart: string): string {
  const parts = parseDateParts(weekStart);
  if (!parts) {
    throw new Error(`Invalid date "${weekStart}": expected valid YYYY-MM-DD.`);
  }
  return addDaysUtc(parts.year, parts.month, parts.day, 6);
}

function compareEntriesNewestFirst(a: TimesheetEntry, b: TimesheetEntry): number {
  return (
    b.date.localeCompare(a.date) ||
    b.startTime.localeCompare(a.startTime) ||
    b.endTime.localeCompare(a.endTime) ||
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function groupByWeek(entries: readonly TimesheetEntry[]): WeekGroup[] {
  const buckets = new Map<string, TimesheetEntry[]>();

  for (const entry of entries) {
    const weekStart = getWeekStart(entry.date);
    const group = buckets.get(weekStart);
    if (group) {
      group.push(entry);
    } else {
      buckets.set(weekStart, [entry]);
    }
  }

  const groups: WeekGroup[] = [];
  for (const [weekStart, weekEntries] of buckets.entries()) {
    const sortedEntries = [...weekEntries].sort(compareEntriesNewestFirst);
    const totalMinutes = sortedEntries.reduce((sum, item) => sum + item.totalMinutes, 0);

    groups.push({
      weekStart,
      weekEnd: getWeekEnd(weekStart),
      totalMinutes,
      entries: sortedEntries,
    });
  }

  return groups.sort((a, b) => b.weekStart.localeCompare(a.weekStart));
}

export function formatWeekRangeLabel(weekStart: string, weekEnd: string): string {
  return `Week of ${formatDayMonth(weekStart)} – ${formatDayMonth(weekEnd)}`;
}
