import AsyncStorage from '@react-native-async-storage/async-storage';
import { isValidDate, parseTime } from '../lib/time';
import type { TimesheetEntry } from '../types';

export const STORAGE_KEY = 'timesheet.entries.v1';

function parseStoredEntry(raw: unknown): TimesheetEntry | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;

  if (typeof record.id !== 'string' || record.id.trim() === '') {
    return null;
  }
  if (typeof record.date !== 'string' || !isValidDate(record.date)) {
    return null;
  }
  if (typeof record.startTime !== 'string' || typeof record.endTime !== 'string') {
    return null;
  }

  const startMin = parseTime(record.startTime);
  const endMin = parseTime(record.endTime);
  if (startMin === null || endMin === null || endMin <= startMin) {
    return null;
  }

  if (
    typeof record.breakMinutes !== 'number' ||
    !Number.isSafeInteger(record.breakMinutes) ||
    record.breakMinutes < 0 ||
    record.breakMinutes >= endMin - startMin
  ) {
    return null;
  }

  if (record.status !== 'Submitted') {
    return null;
  }

  if (
    typeof record.totalMinutes !== 'number' ||
    !Number.isSafeInteger(record.totalMinutes) ||
    record.totalMinutes <= 0
  ) {
    return null;
  }

  if (
    typeof record.createdAt !== 'string' ||
    record.createdAt.trim() === '' ||
    Number.isNaN(Date.parse(record.createdAt))
  ) {
    return null;
  }

  if (record.note !== undefined && typeof record.note !== 'string') {
    return null;
  }

  const trimmedNote = typeof record.note === 'string' ? record.note.trim() : '';

  const entry: TimesheetEntry = {
    id: record.id,
    date: record.date,
    startTime: record.startTime,
    endTime: record.endTime,
    breakMinutes: record.breakMinutes,
    status: 'Submitted',
    totalMinutes: record.totalMinutes,
    createdAt: record.createdAt,
  };

  if (trimmedNote.length > 0) {
    entry.note = trimmedNote;
  }

  return entry;
}

export async function loadEntries(): Promise<TimesheetEntry[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.warn('[timesheetStorage] Corrupted JSON in storage; returning empty list.', error);
    return [];
  }

  if (!Array.isArray(parsed)) {
    console.warn('[timesheetStorage] Invalid storage shape (expected array); returning empty list.');
    return [];
  }

  const validEntries: TimesheetEntry[] = [];
  let droppedCount = 0;

  for (const item of parsed) {
    const entry = parseStoredEntry(item);
    if (entry) {
      validEntries.push(entry);
    } else {
      droppedCount += 1;
    }
  }

  if (droppedCount > 0) {
    console.warn(
      `[timesheetStorage] Filtered out ${droppedCount} malformed timesheet item(s).`
    );
  }

  return validEntries;
}

export async function saveEntries(entries: readonly TimesheetEntry[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}
