export type EntryStatus = 'Submitted';

export type TimesheetEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakMinutes: number;
  note?: string;
  status: EntryStatus;
  totalMinutes: number;
  createdAt: string; // ISO
};

export type TimesheetInput = {
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: string | number;
  note?: string;
};

export type TimesheetValidationErrors = {
  date?: string;
  startTime?: string;
  endTime?: string;
  breakMinutes?: string;
  note?: string;
};

export type TimesheetValidationResult = {
  valid: boolean;
  errors: TimesheetValidationErrors;
};

export type WeekGroup = {
  weekStart: string; // Monday YYYY-MM-DD
  weekEnd: string; // Sunday YYYY-MM-DD
  totalMinutes: number;
  entries: TimesheetEntry[];
};
