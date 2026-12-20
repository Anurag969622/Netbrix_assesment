import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createTimesheetEntry,
  removeTimesheetEntry,
  replaceTimesheetEntry,
  updateTimesheetEntry,
} from '../lib/entries';
import { loadEntries, saveEntries } from '../storage/timesheetStorage';
import type { TimesheetEntry, TimesheetInput } from '../types';

export type UseTimesheetsResult = {
  entries: TimesheetEntry[];
  loading: boolean;
  error: string | null;
  addEntry: (input: TimesheetInput) => Promise<TimesheetEntry | null>;
  updateEntry: (id: string, input: TimesheetInput) => Promise<TimesheetEntry | null>;
  deleteEntry: (id: string) => Promise<boolean>;
  retrySave: () => Promise<boolean>;
  clearError: () => void;
};

function generateEntryId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useTimesheets(): UseTimesheetsResult {
  const [entries, setEntries] = useState<TimesheetEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const entriesRef = useRef<TimesheetEntry[]>([]);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());

  const persistSnapshot = useCallback(async (): Promise<boolean> => {
    setError(null);
    let writeError: unknown = null;
    const run = writeChainRef.current.then(async () => {
      try {
        await saveEntries(entriesRef.current);
      } catch (err) {
        writeError = err;
      }
    });
    writeChainRef.current = run;
    await run;

    if (writeError !== null) {
      const detail =
        writeError instanceof Error ? writeError.message : 'Unknown storage error';
      setError(
        `Changes were kept in the app, but saving to device storage failed (${detail}).`
      );
      return false;
    }

    return true;
  }, []);

  useEffect(() => {
    let active = true;

    async function loadOnMount() {
      try {
        const loaded = await loadEntries();
        if (!active) {
          return;
        }
        const hadPendingEntries = entriesRef.current.length > 0;
        const merged = hadPendingEntries ? [...entriesRef.current, ...loaded] : loaded;
        entriesRef.current = merged;
        setEntries(merged);
        if (hadPendingEntries && loaded.length > 0) {
          await persistSnapshot();
        }
      } catch (err) {
        if (!active) {
          return;
        }
        const detail = err instanceof Error ? err.message : 'Unknown storage error';
        setError(`Could not load saved entries (${detail}).`);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadOnMount();

    return () => {
      active = false;
    };
  }, [persistSnapshot]);

  const commitEntries = useCallback(
    async (updater: (current: TimesheetEntry[]) => TimesheetEntry[]): Promise<boolean> => {
      const nextEntries = updater(entriesRef.current);
      entriesRef.current = nextEntries;
      setEntries(nextEntries);
      return persistSnapshot();
    },
    [persistSnapshot]
  );

  const addEntry = useCallback(
    async (input: TimesheetInput): Promise<TimesheetEntry | null> => {
      const result = createTimesheetEntry(
        input,
        generateEntryId(),
        new Date().toISOString()
      );
      if (!result.ok) {
        setError(result.error);
        return null;
      }

      await commitEntries((current) => [result.entry, ...current]);
      return result.entry;
    },
    [commitEntries]
  );

  const updateEntry = useCallback(
    async (id: string, input: TimesheetInput): Promise<TimesheetEntry | null> => {
      const existing = entriesRef.current.find((item) => item.id === id);
      if (!existing) {
        setError('Could not find the entry to update.');
        return null;
      }

      const result = updateTimesheetEntry(existing, input);
      if (!result.ok) {
        setError(result.error);
        return null;
      }

      await commitEntries((current) => replaceTimesheetEntry(current, result.entry));
      return result.entry;
    },
    [commitEntries]
  );

  const deleteEntry = useCallback(
    async (id: string): Promise<boolean> => {
      return commitEntries((current) => removeTimesheetEntry(current, id));
    },
    [commitEntries]
  );

  const retrySave = useCallback(async (): Promise<boolean> => {
    return persistSnapshot();
  }, [persistSnapshot]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    entries,
    loading,
    error,
    addEntry,
    updateEntry,
    deleteEntry,
    retrySave,
    clearError,
  };
}
