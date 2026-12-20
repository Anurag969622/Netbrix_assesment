import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { STORAGE_KEY } from '../../storage/timesheetStorage';
import type { TimesheetEntry } from '../../types';
import { useTimesheets, type UseTimesheetsResult } from '../useTimesheets';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('useTimesheets hook', () => {
  let root: Root | null = null;
  let hookResult: UseTimesheetsResult;

  function Harness() {
    hookResult = useTimesheets();
    return null;
  }

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(async () => {
    if (root) {
      const currentRoot = root;
      root = null;
      await act(async () => {
        currentRoot.unmount();
      });
    }
  });

  it('adds, updates, and deletes entries while persisting to AsyncStorage', async () => {
    root = createRoot();
    await act(async () => {
      root?.render(<Harness />);
    });

    expect(hookResult.loading).toBe(false);
    expect(hookResult.entries).toEqual([]);

    let created: TimesheetEntry | null = null;
    await act(async () => {
      created = await hookResult.addEntry({
        date: '2025-12-15',
        startTime: '09:00',
        endTime: '17:30',
        breakMinutes: '30',
        note: 'Initial note',
      });
    });

    expect(created).not.toBeNull();
    expect(hookResult.entries).toHaveLength(1);
    expect(hookResult.entries[0]?.totalMinutes).toBe(480);
    expect(hookResult.entries[0]?.status).toBe('Submitted');

    let updated: TimesheetEntry | null = null;
    await act(async () => {
      updated = await hookResult.updateEntry(created!.id, {
        date: '2025-12-15',
        startTime: '09:00',
        endTime: '17:30',
        breakMinutes: '60',
        note: '',
      });
    });

    expect(updated).not.toBeNull();
    expect(hookResult.entries[0]?.totalMinutes).toBe(450);
    expect(hookResult.entries[0]?.breakMinutes).toBe(60);
    expect(hookResult.entries[0]?.status).toBe('Submitted');
    expect(hookResult.entries[0]?.note).toBeUndefined();

    const storedAfterEdit = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]'
    ) as TimesheetEntry[];
    expect(storedAfterEdit).toHaveLength(1);
    expect(storedAfterEdit[0]?.totalMinutes).toBe(450);

    await act(async () => {
      const deleted = await hookResult.deleteEntry(created!.id);
      expect(deleted).toBe(true);
    });

    expect(hookResult.entries).toEqual([]);
    const storedAfterDelete = JSON.parse(
      (await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]'
    ) as TimesheetEntry[];
    expect(storedAfterDelete).toEqual([]);
  });

  it('keeps state changes and surfaces an error if persisting fails', async () => {
    root = createRoot();
    await act(async () => {
      root?.render(<Harness />);
    });

    const setItemSpy = jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('Disk full'));

    await act(async () => {
      await hookResult.addEntry({
        date: '2025-12-15',
        startTime: '09:00',
        endTime: '12:00',
        breakMinutes: '0',
      });
    });

    expect(hookResult.entries).toHaveLength(1);
    expect(hookResult.error).toContain('Disk full');

    setItemSpy.mockRestore();

    await act(async () => {
      const retried = await hookResult.retrySave();
      expect(retried).toBe(true);
    });
    expect(hookResult.error).toBeNull();
  });
});
