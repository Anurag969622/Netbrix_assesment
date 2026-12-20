import {
  calculateTotalMinutes,
  formatDayMonth,
  formatDecimalHours,
  formatDisplayDate,
  formatDuration,
  getTodayDateString,
  isValidDate,
  parseBreakMinutes,
  parseTime,
} from '../time';

describe('parseTime', () => {
  it('parses valid 24-hour HH:mm strings into minutes since midnight', () => {
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('09:30')).toBe(570);
    expect(parseTime('17:45')).toBe(1065);
    expect(parseTime('23:59')).toBe(1439);
  });

  it('rejects invalid formats and out-of-range times', () => {
    expect(parseTime('')).toBeNull();
    expect(parseTime('9:30')).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('12:60')).toBeNull();
    expect(parseTime('-01:00')).toBeNull();
    expect(parseTime('12:3')).toBeNull();
    expect(parseTime('ab:cd')).toBeNull();
  });
});

describe('isValidDate', () => {
  it('accepts valid YYYY-MM-DD calendar dates including leap days', () => {
    expect(isValidDate('2025-01-15')).toBe(true);
    expect(isValidDate('2025-04-30')).toBe(true);
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('2000-02-29')).toBe(true);
  });

  it('rejects impossible calendar dates, non-leap Feb 29, and bad formats', () => {
    expect(isValidDate('2025-02-30')).toBe(false);
    expect(isValidDate('2025-02-29')).toBe(false);
    expect(isValidDate('1900-02-29')).toBe(false);
    expect(isValidDate('2025-04-31')).toBe(false);
    expect(isValidDate('2025-13-01')).toBe(false);
    expect(isValidDate('2025-00-10')).toBe(false);
    expect(isValidDate('2025-01-00')).toBe(false);
    expect(isValidDate('2025-1-5')).toBe(false);
    expect(isValidDate('')).toBe(false);
  });
});

describe('parseBreakMinutes', () => {
  it('accepts integer >= 0 strings and numbers', () => {
    expect(parseBreakMinutes(0)).toBe(0);
    expect(parseBreakMinutes(45)).toBe(45);
    expect(parseBreakMinutes('0')).toBe(0);
    expect(parseBreakMinutes(' 30 ')).toBe(30);
  });

  it('rejects empty, negative, fractional, or non-numeric values', () => {
    expect(parseBreakMinutes('')).toBeNull();
    expect(parseBreakMinutes('   ')).toBeNull();
    expect(parseBreakMinutes('-5')).toBeNull();
    expect(parseBreakMinutes(-1)).toBeNull();
    expect(parseBreakMinutes('15.5')).toBeNull();
    expect(parseBreakMinutes(15.5)).toBeNull();
    expect(parseBreakMinutes('abc')).toBeNull();
  });
});

describe('calculateTotalMinutes', () => {
  it('calculates (end - start) - breakMinutes for normal shifts', () => {
    expect(calculateTotalMinutes('09:00', '17:30', 30)).toBe(480);
    expect(calculateTotalMinutes('08:15', '12:00', 0)).toBe(225);
  });

  it('returns 0 when break is equal to or greater than shift length', () => {
    expect(calculateTotalMinutes('09:00', '10:00', 60)).toBe(0);
    expect(calculateTotalMinutes('09:00', '10:00', 90)).toBe(0);
  });

  it('returns 0 when end == start, end < start, or inputs are invalid', () => {
    expect(calculateTotalMinutes('09:00', '09:00', 0)).toBe(0);
    expect(calculateTotalMinutes('17:00', '09:00', 0)).toBe(0);
    expect(calculateTotalMinutes('invalid', '17:00', 0)).toBe(0);
    expect(calculateTotalMinutes('09:00', '17:00', -10)).toBe(0);
    expect(calculateTotalMinutes('09:00', '17:00', 10.5)).toBe(0);
  });
});

describe('duration formatting', () => {
  it('formats minutes as Xh YYm and decimal hours', () => {
    expect(formatDuration(450)).toBe('7h 30m');
    expect(formatDecimalHours(450)).toBe('7.50');

    expect(formatDuration(480)).toBe('8h 00m');
    expect(formatDecimalHours(480)).toBe('8.00');

    expect(formatDuration(65)).toBe('1h 05m');
    expect(formatDecimalHours(45)).toBe('0.75');

    expect(formatDuration(0)).toBe('0h 00m');
    expect(formatDecimalHours(-10)).toBe('0.00');
  });
});

describe('getTodayDateString', () => {
  it('formats the local calendar date as YYYY-MM-DD', () => {
    const sample = new Date(2026, 11, 20, 23, 59, 59);
    expect(getTodayDateString(sample)).toBe('2026-12-20');
  });
});

describe('date display formatting', () => {
  it('formats day/month and full weekday date strings without timezone shifts', () => {
    expect(formatDayMonth('2025-12-15')).toBe('15 Dec');
    expect(formatDayMonth('2025-01-05')).toBe('5 Jan');
    expect(formatDisplayDate('2025-12-15')).toBe('Mon, 15 Dec 2025');
    expect(formatDisplayDate('2025-01-05')).toBe('Sun, 5 Jan 2025');
    expect(formatDisplayDate('2024-02-29')).toBe('Thu, 29 Feb 2024');
  });
});
