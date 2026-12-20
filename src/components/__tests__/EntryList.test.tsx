import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from 'react';
import { Alert } from 'react-native';
import { createRoot, type JsonNode, type Root, type TestInstance } from 'test-renderer';
import App from '../../../App';
import type { TimesheetEntry } from '../../types';
import { EntryList } from '../EntryList';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function collectText(node: JsonNode | null): string {
  if (node === null) {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  const joiner = node.type === 'Text' ? '' : ' ';
  return node.children.map(collectText).join(joiner);
}

function findByA11yLabel(container: TestInstance, label: string): TestInstance {
  const matches = container.queryAll(
    (node) => node.props.accessibilityLabel === label
  );
  const first = matches[0];
  if (!first) {
    throw new Error(`Could not find node with accessibilityLabel="${label}"`);
  }
  return first;
}

function press(node: TestInstance): void {
  const target = {};
  node.props.onClick({ currentTarget: target, target });
}

const sampleEntries: TimesheetEntry[] = [
  {
    id: 'entry-older-week',
    date: '2025-12-10',
    startTime: '09:00',
    endTime: '17:00',
    breakMinutes: 30,
    status: 'Submitted',
    totalMinutes: 450,
    createdAt: '2025-12-10T17:05:00.000Z',
  },
  {
    id: 'entry-monday',
    date: '2025-12-15',
    startTime: '09:00',
    endTime: '17:30',
    breakMinutes: 30,
    note: 'Implemented form validation and storage',
    status: 'Submitted',
    totalMinutes: 480,
    createdAt: '2025-12-15T17:35:00.000Z',
  },
  {
    id: 'entry-wednesday',
    date: '2025-12-17',
    startTime: '10:00',
    endTime: '14:00',
    breakMinutes: 0,
    status: 'Submitted',
    totalMinutes: 240,
    createdAt: '2025-12-17T14:05:00.000Z',
  },
];

describe('EntryList and App rendering', () => {
  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;
  let root: Root | null = null;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(async () => {
    if (root) {
      const currentRoot = root;
      root = null;
      await act(async () => {
        currentRoot.unmount();
      });
    }
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it('renders loading state without warnings', async () => {
    root = createRoot();
    await act(async () => {
      root?.render(
        <EntryList
          entries={[]}
          loading
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
      );
    });

    const text = collectText(root.container.toJSON());
    expect(text).toContain('Loading saved entries...');
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('renders friendly empty state when there are no entries', async () => {
    root = createRoot();
    await act(async () => {
      root?.render(
        <EntryList
          entries={[]}
          loading={false}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
      );
    });

    const text = collectText(root.container.toJSON());
    expect(text).toContain('No timesheet entries yet');
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('renders grouped weeks, weekly totals, formatted rows, and newest first with zero warnings', async () => {
    root = createRoot();
    await act(async () => {
      root?.render(
        <EntryList
          entries={sampleEntries}
          loading={false}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
      );
    });

    const text = collectText(root.container.toJSON());

    expect(text).toContain('Week of 15 Dec – 21 Dec');
    expect(text).toContain('12h 00m');
    expect(text).toContain('12.00 hrs');

    expect(text).toContain('Week of 8 Dec – 14 Dec');
    expect(text).toContain('7h 30m');
    expect(text).toContain('7.50 hrs');

    expect(text).toContain('Wed, 17 Dec 2025');
    expect(text).toContain('Mon, 15 Dec 2025');
    expect(text).toContain('09:00 – 17:30');
    expect(text).toContain('Break: 30m');
    expect(text).toContain('8h 00m');
    expect(text).toContain('8.00 hrs');
    expect(text).toContain('Implemented form validation and storage');
    expect(text).toContain('Submitted');

    // Newest week and newest entry within the week appear first.
    expect(text.indexOf('Week of 15 Dec – 21 Dec')).toBeLessThan(
      text.indexOf('Week of 8 Dec – 14 Dec')
    );
    expect(text.indexOf('Wed, 17 Dec 2025')).toBeLessThan(
      text.indexOf('Mon, 15 Dec 2025')
    );

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('renders App with SectionList header and loaded entries without VirtualizedList or key warnings', async () => {
    await AsyncStorage.setItem(
      'timesheet.entries.v1',
      JSON.stringify(sampleEntries)
    );

    root = createRoot();
    await act(async () => {
      root?.render(<App />);
    });

    const text = collectText(root.container.toJSON());
    expect(text).toContain('Timesheet');
    expect(text).toContain('Log Shift');
    expect(text).toContain('Week of 15 Dec – 21 Dec');
    expect(text).toContain('Mon, 15 Dec 2025');

    expect(errorSpy).not.toHaveBeenCalled();
    const relevantWarnings = warnSpy.mock.calls.filter(
      (call) => !String(call[0]).includes('SafeAreaView has been deprecated')
    );
    expect(relevantWarnings).toEqual([]);
  });

  it('triggers Edit callback and confirms Delete via Alert before deleting', async () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    try {
      root = createRoot();
      await act(async () => {
        root?.render(
          <EntryList
            entries={[sampleEntries[1]!]}
            loading={false}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        );
      });

      const editBtn = findByA11yLabel(
        root.container,
        'Edit entry for Mon, 15 Dec 2025 09:00 to 17:30'
      );
      await act(async () => {
        press(editBtn);
      });
      expect(onEdit).toHaveBeenCalledTimes(1);
      expect(onEdit).toHaveBeenCalledWith(sampleEntries[1]);

      const deleteBtn = findByA11yLabel(
        root.container,
        'Delete entry for Mon, 15 Dec 2025 09:00 to 17:30'
      );
      await act(async () => {
        press(deleteBtn);
      });

      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(onDelete).not.toHaveBeenCalled();

      const buttons = alertSpy.mock.calls[0]?.[2];
      const confirmButton = buttons?.find((btn) => btn.text === 'Delete');
      expect(confirmButton).toBeDefined();

      await act(async () => {
        confirmButton?.onPress?.();
      });
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(onDelete).toHaveBeenCalledWith('entry-monday');
    } finally {
      alertSpy.mockRestore();
    }
  });
});
