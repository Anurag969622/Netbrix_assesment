import type {
  TimesheetInput,
  TimesheetValidationErrors,
  TimesheetValidationResult,
} from '../types';
import { isValidDate, parseBreakMinutes, parseTime } from './time';

export const MAX_NOTE_LENGTH = 200;

export function validateTimesheet(input: TimesheetInput): TimesheetValidationResult {
  const errors: TimesheetValidationErrors = {};

  const date = typeof input.date === 'string' ? input.date.trim() : '';
  const startTime = typeof input.startTime === 'string' ? input.startTime.trim() : '';
  const endTime = typeof input.endTime === 'string' ? input.endTime.trim() : '';
  const note = typeof input.note === 'string' ? input.note : '';

  if (date === '') {
    errors.date = 'Date is required (YYYY-MM-DD).';
  } else if (!isValidDate(date)) {
    errors.date = 'Enter a valid date in YYYY-MM-DD format.';
  }

  let startMin: number | null = null;
  if (startTime === '') {
    errors.startTime = 'Start time is required (HH:mm).';
  } else {
    startMin = parseTime(startTime);
    if (startMin === null) {
      errors.startTime = 'Enter a valid start time in 24-hour HH:mm format.';
    }
  }

  let endMin: number | null = null;
  if (endTime === '') {
    errors.endTime = 'End time is required (HH:mm).';
  } else {
    endMin = parseTime(endTime);
    if (endMin === null) {
      errors.endTime = 'Enter a valid end time in 24-hour HH:mm format.';
    }
  }

  if (startMin !== null && endMin !== null) {
    if (endMin < startMin) {
      errors.endTime =
        'End time must be after start time (overnight shifts are not supported).';
    } else if (endMin === startMin) {
      errors.endTime = 'End time must be strictly after start time.';
    }
  }

  const breakInputEmpty =
    typeof input.breakMinutes === 'string' && input.breakMinutes.trim() === '';
  const parsedBreak = parseBreakMinutes(input.breakMinutes);

  if (breakInputEmpty) {
    errors.breakMinutes = 'Break minutes is required (enter 0 for no break).';
  } else if (parsedBreak === null) {
    errors.breakMinutes = 'Break must be a whole number of minutes (0 or more).';
  } else if (startMin !== null && endMin !== null && endMin > startMin) {
    const shiftMinutes = endMin - startMin;
    if (parsedBreak >= shiftMinutes) {
      errors.breakMinutes = 'Break must be shorter than the shift length.';
    }
  }

  if (note.length > MAX_NOTE_LENGTH) {
    errors.note = `Note must be ${MAX_NOTE_LENGTH} characters or fewer.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
