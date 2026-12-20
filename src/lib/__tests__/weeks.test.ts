import type { TimesheetEntry } from '../../types';
import {
  formatWeekRangeLabel,
  getWeekEnd,
  getWeekStart,
  groupByWeek,
} from '../weeks';

function makeEntry(
  overrides: Partial<TimesheetEntry> & Pick<TimesheetEntry, 'id' | 'date' | 'totalMinutes'>
): TimesheetEntry {
  return {
    startTime: '09:00',
    endTime: '17:00',
    breakMinutes: 0,
    status: 'Submitted',
    createdAt: '2025-01-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('getWeekStart', () => {
  it('returns the Monday of the week for any weekday', () => {
    expect(getWeekStart('2025-03-10')).toBe('2025-03-10'); // Monday
    expect(getWeekStart('2025-03-12')).toBe('2025-03-10'); // Wednesday
    expect(getWeekStart('2025-03-15')).toBe('2025-03-10'); // Saturday
  });

  it('assigns Sunday to the previous Monday week', () => {
    expect(getWeekStart('2025-03-16')).toBe('2025-03-10'); // Sunday
    expect(getWeekStart('2026-12-20')).toBe('2026-12-14'); // Sunday
  });

  it('handles weeks crossing month and leap-year boundaries', () => {
    expect(getWeekStart('2025-03-02')).toBe('2025-02-24'); // Sun Mar 2 -> Mon Feb 24
    expect(getWeekStart('2024-03-01')).toBe('2024-02-26'); // Fri Mar 1 (leap year) -> Mon Feb 26
    expect(getWeekStart('2024-03-03')).toBe('2024-02-26'); // Sun Mar 3 (leap year) -> Mon Feb 26
  });

  it('handles weeks crossing year boundaries', () => {
    expect(getWeekStart('2025-01-01')).toBe('2024-12-30'); // Wed Jan 1, 2025 -> Mon Dec 30, 2024
    expect(getWeekStart('2025-01-05')).toBe('2024-12-30'); // Sun Jan 5, 2025 -> Mon Dec 30, 2024
    expect(getWeekStart('2023-12-31')).toBe('2023-12-25'); // Sun Dec 31, 2023 -> Mon Dec 25, 2023
    expect(getWeekStart('2024-01-01')).toBe('2024-01-01'); // Mon Jan 1, 2024 -> Mon Jan 1, 2024
  });

  it('throws on invalid dates', () => {
    expect(() => getWeekStart('2025-02-30')).toThrow();
  });
});

describe('getWeekEnd', () => {
  it('returns the Sunday 6 days after weekStart across month/year boundaries', () => {
    expect(getWeekEnd('2024-12-30')).toBe('2025-01-05');
    expect(getWeekEnd('2025-02-24')).toBe('2025-03-02');
  });
});

describe('groupByWeek', () => {
  it('returns an empty array when there are no entries', () => {
    expect(groupByWeek([])).toEqual([]);
  });

  it('groups entries by Monday-Sunday week, sums totals, and sorts newest first', () => {
    const entries: TimesheetEntry[] = [
      makeEntry({
        id: '1',
        date: '2024-12-30',
        startTime: '09:00',
        endTime: '17:00',
        totalMinutes: 480,
        createdAt: '2024-12-30T17:05:00.000Z',
      }),
      makeEntry({
        id: '2',
        date: '2025-01-05', // Sunday -> same week as 2024-12-30
        startTime: '10:00',
        endTime: '14:00',
        totalMinutes: 240,
        createdAt: '2025-01-05T14:05:00.000Z',
      }),
      makeEntry({
        id: '3',
        date: '2025-01-06', // Next Monday -> newer week
        startTime: '08:00',
        endTime: '12:00',
        totalMinutes: 240,
        createdAt: '2025-01-06T12:05:00.000Z',
      }),
      makeEntry({
        id: '4',
        date: '2025-01-06', // Same day, later shift
        startTime: '13:00',
        endTime: '17:30',
        totalMinutes: 270,
        createdAt: '2025-01-06T17:35:00.000Z',
      }),
    ];

    const originalOrder = entries.map((e) => e.id);
    const groups = groupByWeek(entries);

    expect(entries.map((e) => e.id)).toEqual(originalOrder);
    expect(groups).toHaveLength(2);

    // Newest week first: 2025-01-06 .. 2025-01-12
    expect(groups[0]?.weekStart).toBe('2025-01-06');
    expect(groups[0]?.weekEnd).toBe('2025-01-12');
    expect(groups[0]?.totalMinutes).toBe(510);
    expect(groups[0]?.entries.map((e) => e.id)).toEqual(['4', '3']);

    // Previous week crossing year boundary: 2024-12-30 .. 2025-01-05
    expect(groups[1]?.weekStart).toBe('2024-12-30');
    expect(groups[1]?.weekEnd).toBe('2025-01-05');
    expect(groups[1]?.totalMinutes).toBe(720);
    expect(groups[1]?.entries.map((e) => e.id)).toEqual(['2', '1']);
  });
});

describe('formatWeekRangeLabel', () => {
  it('formats Monday-Sunday ranges cleanly within and across months/years', () => {
    expect(formatWeekRangeLabel('2025-12-15', '2025-12-21')).toBe(
      'Week of 15 Dec – 21 Dec'
    );
    expect(formatWeekRangeLabel('2024-12-30', '2025-01-05')).toBe(
      'Week of 30 Dec – 5 Jan'
    );
  });
});
