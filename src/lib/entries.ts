import type { TimesheetEntry, TimesheetInput } from '../types';
import { calculateTotalMinutes, parseBreakMinutes } from './time';
import { validateTimesheet } from './validation';

export type EntryBuildResult =
  | { ok: true; entry: TimesheetEntry }
  | { ok: false; error: string };

type NormalizedEntryFields = {
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  note?: string;
  totalMinutes: number;
};

function normalizeValidatedFields(
  input: TimesheetInput
): { ok: true; fields: NormalizedEntryFields } | { ok: false; error: string } {
  const validation = validateTimesheet(input);
  const parsedBreak = parseBreakMinutes(input.breakMinutes);

  if (!validation.valid || parsedBreak === null) {
    const firstError =
      Object.values(validation.errors).find(Boolean) ?? 'Invalid timesheet entry.';
    return { ok: false, error: firstError };
  }

  const date = input.date.trim();
  const startTime = input.startTime.trim();
  const endTime = input.endTime.trim();
  const trimmedNote = input.note?.trim() ?? '';

  const fields: NormalizedEntryFields = {
    date,
    startTime,
    endTime,
    breakMinutes: parsedBreak,
    totalMinutes: calculateTotalMinutes(startTime, endTime, parsedBreak),
  };

  if (trimmedNote.length > 0) {
    fields.note = trimmedNote;
  }

  return { ok: true, fields };
}

export function createTimesheetEntry(
  input: TimesheetInput,
  id: string,
  createdAt: string
): EntryBuildResult {
  const normalized = normalizeValidatedFields(input);
  if (!normalized.ok) {
    return normalized;
  }

  return {
    ok: true,
    entry: {
      id,
      ...normalized.fields,
      status: 'Submitted',
      createdAt,
    },
  };
}

export function updateTimesheetEntry(
  existing: TimesheetEntry,
  input: TimesheetInput
): EntryBuildResult {
  const normalized = normalizeValidatedFields(input);
  if (!normalized.ok) {
    return normalized;
  }

  // Construct fresh entry without spreading existing.note so cleared notes are omitted.
  return {
    ok: true,
    entry: {
      id: existing.id,
      ...normalized.fields,
      status: 'Submitted',
      createdAt: existing.createdAt,
    },
  };
}

export function replaceTimesheetEntry(
  entries: readonly TimesheetEntry[],
  updated: TimesheetEntry
): TimesheetEntry[] {
  return entries.map((item) => (item.id === updated.id ? updated : item));
}

export function removeTimesheetEntry(
  entries: readonly TimesheetEntry[],
  id: string
): TimesheetEntry[] {
  return entries.filter((item) => item.id !== id);
}
