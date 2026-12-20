import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TimesheetEntry } from '../../types';
import { loadEntries, saveEntries, STORAGE_KEY } from '../timesheetStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const validEntry: TimesheetEntry = {
  id: '1700000000000-abc123',
  date: '2025-03-12',
  startTime: '09:00',
  endTime: '17:30',
  breakMinutes: 30,
  note: 'Sprint planning and API integration',
  status: 'Submitted',
  totalMinutes: 480,
  createdAt: '2025-03-12T17:35:00.000Z',
};

const validEntryWithoutNote: TimesheetEntry = {
  id: '1700000000001-xyz789',
  date: '2025-03-13',
  startTime: '08:30',
  endTime: '12:30',
  breakMinutes: 0,
  status: 'Submitted',
  totalMinutes: 240,
  createdAt: '2025-03-13T12:31:00.000Z',
};

describe('timesheetStorage', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('returns an empty array when storage has no data', async () => {
    const entries = await loadEntries();

    expect(entries).toEqual([]);
    expect(AsyncStorage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('saves and loads valid entries under key "timesheet.entries.v1"', async () => {
    await saveEntries([validEntry, validEntryWithoutNote]);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'timesheet.entries.v1',
      JSON.stringify([validEntry, validEntryWithoutNote])
    );

    const loaded = await loadEntries();
    expect(loaded).toEqual([validEntry, validEntryWithoutNote]);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('returns [] and logs a warning on corrupted JSON', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{corrupted-json');

    const loaded = await loadEntries();

    expect(loaded).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('returns [] and logs a warning when stored JSON has the wrong shape', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: [validEntry] }));
    expect(await loadEntries()).toEqual([]);

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify('not-an-array'));
    expect(await loadEntries()).toEqual([]);

    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  it('filters out malformed items while preserving valid entries', async () => {
    const mixedPayload = [
      validEntry,
      null,
      'string-item',
      { ...validEntry, id: '' }, // empty id
      { ...validEntry, date: '2025-02-30' }, // impossible date
      { ...validEntry, startTime: '17:00', endTime: '09:00' }, // end < start
      { ...validEntry, startTime: '09:00', endTime: '09:00' }, // end == start
      { ...validEntry, breakMinutes: -5 }, // negative break
      { ...validEntry, startTime: '09:00', endTime: '10:00', breakMinutes: 60 }, // break >= shift
      { ...validEntry, status: 'Draft' }, // invalid status
      { ...validEntry, totalMinutes: 0 }, // non-positive totalMinutes
      { ...validEntry, note: 123 }, // non-string note
      { ...validEntry, createdAt: 'not-a-date' }, // invalid ISO timestamp
      validEntryWithoutNote,
    ];

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mixedPayload));

    const loaded = await loadEntries();

    expect(loaded).toEqual([validEntry, validEntryWithoutNote]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
