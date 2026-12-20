import type { TimesheetEntry } from '../../types';
import {
  createTimesheetEntry,
  removeTimesheetEntry,
  replaceTimesheetEntry,
  updateTimesheetEntry,
} from '../entries';

const baseEntry: TimesheetEntry = {
  id: 'entry-1',
  date: '2025-12-15',
  startTime: '09:00',
  endTime: '17:30',
  breakMinutes: 30,
  note: 'Original note',
  status: 'Submitted',
  totalMinutes: 480,
  createdAt: '2025-12-15T17:35:00.000Z',
};

describe('createTimesheetEntry', () => {
  it('validates input, trims fields, calculates totalMinutes, and sets status Submitted', () => {
    const result = createTimesheetEntry(
      {
        date: '2025-12-15',
        startTime: '09:00',
        endTime: '17:30',
        breakMinutes: '30',
        note: '  Wrapped up API  ',
      },
      'new-1',
      '2025-12-15T18:00:00.000Z'
    );

    expect(result).toEqual({
      ok: true,
      entry: {
        id: 'new-1',
        date: '2025-12-15',
        startTime: '09:00',
        endTime: '17:30',
        breakMinutes: 30,
        note: 'Wrapped up API',
        status: 'Submitted',
        totalMinutes: 480,
        createdAt: '2025-12-15T18:00:00.000Z',
      },
    });
  });

  it('rejects invalid input and returns an error', () => {
    const result = createTimesheetEntry(
      {
        date: '2025-12-15',
        startTime: '17:00',
        endTime: '09:00',
        breakMinutes: '0',
      },
      'bad-1',
      '2025-12-15T18:00:00.000Z'
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.toLowerCase()).toContain('overnight');
    }
  });
});

describe('updateTimesheetEntry', () => {
  it('re-validates, recalculates totalMinutes, preserves id/createdAt/status, and drops cleared note', () => {
    const result = updateTimesheetEntry(baseEntry, {
      date: '2025-12-16',
      startTime: '08:30',
      endTime: '16:00',
      breakMinutes: '45',
      note: '   ',
    });

    expect(result).toEqual({
      ok: true,
      entry: {
        id: 'entry-1',
        date: '2025-12-16',
        startTime: '08:30',
        endTime: '16:00',
        breakMinutes: 45,
        status: 'Submitted',
        totalMinutes: 405,
        createdAt: '2025-12-15T17:35:00.000Z',
      },
    });
    if (result.ok) {
      expect('note' in result.entry).toBe(false);
    }
  });

  it('rejects invalid updates without returning an entry', () => {
    const result = updateTimesheetEntry(baseEntry, {
      date: '2025-12-15',
      startTime: '09:00',
      endTime: '10:00',
      breakMinutes: '60',
    });

    expect(result.ok).toBe(false);
  });
});

describe('replaceTimesheetEntry and removeTimesheetEntry', () => {
  const secondEntry: TimesheetEntry = {
    ...baseEntry,
    id: 'entry-2',
    date: '2025-12-16',
  };

  it('replaces a matching entry without mutating the source array', () => {
    const list = [baseEntry, secondEntry];
    const updated: TimesheetEntry = { ...secondEntry, breakMinutes: 0, totalMinutes: 510 };

    const next = replaceTimesheetEntry(list, updated);

    expect(next).toEqual([baseEntry, updated]);
    expect(list[1]?.totalMinutes).toBe(480);
  });

  it('removes a matching entry by id without mutating the source array', () => {
    const list = [baseEntry, secondEntry];
    const next = removeTimesheetEntry(list, 'entry-1');

    expect(next).toEqual([secondEntry]);
    expect(list).toHaveLength(2);
  });
});
