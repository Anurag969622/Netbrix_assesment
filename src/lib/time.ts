export type DateParts = {
  year: number;
  month: number;
  day: number;
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
const NON_NEG_INT_PATTERN = /^\d+$/;
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getDaysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function formatDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateParts(dateStr: string): DateParts | null {
  if (typeof dateStr !== 'string') {
    return null;
  }
  const match = DATE_PATTERN.exec(dateStr);
  if (!match) {
    return null;
  }

  const year = Number.parseInt(match[1] ?? '', 10);
  const month = Number.parseInt(match[2] ?? '', 10);
  const day = Number.parseInt(match[3] ?? '', 10);

  if (year < 1 || month < 1 || month > 12) {
    return null;
  }
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return null;
  }

  return { year, month, day };
}

export function isValidDate(dateStr: string): boolean {
  return parseDateParts(dateStr) !== null;
}

export function getTodayDateString(now: Date = new Date()): string {
  return formatDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function parseTime(timeStr: string): number | null {
  if (typeof timeStr !== 'string') {
    return null;
  }
  const match = TIME_PATTERN.exec(timeStr);
  if (!match) {
    return null;
  }

  const hours = Number.parseInt(match[1] ?? '', 10);
  const minutes = Number.parseInt(match[2] ?? '', 10);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

export function parseBreakMinutes(value: string | number): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!NON_NEG_INT_PATTERN.test(trimmed)) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function calculateTotalMinutes(
  start: string,
  end: string,
  breakMinutes: number
): number {
  const startMin = parseTime(start);
  const endMin = parseTime(end);

  if (
    startMin === null ||
    endMin === null ||
    !Number.isInteger(breakMinutes) ||
    breakMinutes < 0 ||
    endMin <= startMin
  ) {
    return 0;
  }

  const total = endMin - startMin - breakMinutes;
  return total > 0 ? total : 0;
}

export function formatDuration(minutes: number): string {
  const safeMinutes = Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 0;
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatDecimalHours(minutes: number): string {
  const safeMinutes = Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 0;
  return (safeMinutes / 60).toFixed(2);
}

export function formatDayMonth(dateStr: string): string {
  const parts = parseDateParts(dateStr);
  if (!parts) {
    return dateStr;
  }
  const monthName = MONTH_SHORT[parts.month - 1] ?? '';
  return `${parts.day} ${monthName}`;
}

export function formatDisplayDate(dateStr: string): string {
  const parts = parseDateParts(dateStr);
  if (!parts) {
    return dateStr;
  }
  const weekdayIndex = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day)
  ).getUTCDay();
  const weekday = WEEKDAY_SHORT[weekdayIndex] ?? '';
  const monthName = MONTH_SHORT[parts.month - 1] ?? '';
  return `${weekday}, ${parts.day} ${monthName} ${parts.year}`;
}
