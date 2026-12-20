import { act } from 'react';
import { createRoot, type JsonNode, type Root, type TestInstance } from 'test-renderer';
import type { TimesheetEntry } from '../../types';
import { TimesheetForm } from '../TimesheetForm';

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

describe('TimesheetForm', () => {
  let root: Root | null = null;
  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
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

  it('shows "--" and hides validation errors on first render, then reveals errors on submit', async () => {
    const onSubmit = jest.fn(async () => null);
    root = createRoot();

    await act(async () => {
      root?.render(<TimesheetForm onSubmit={onSubmit} />);
    });

    let text = collectText(root.container.toJSON());
    expect(text).toContain('--');
    expect(text).not.toContain('Start time is required');
    expect(text).not.toContain('End time is required');

    const submitBtn = findByA11yLabel(
      root.container,
      'Submit timesheet entry'
    );
    await act(async () => {
      press(submitBtn);
    });

    text = collectText(root.container.toJSON());
    expect(text).toContain('Start time is required (HH:mm).');
    expect(text).toContain('End time is required (HH:mm).');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('rejects non-integer break values like "abc" and "1.5" and shows note length error over 200 chars', async () => {
    const onSubmit = jest.fn(async () => null);
    root = createRoot();

    await act(async () => {
      root?.render(<TimesheetForm onSubmit={onSubmit} />);
    });

    const breakInput = findByA11yLabel(
      root.container,
      'Unpaid break in minutes'
    );

    for (const badBreak of ['abc', '1.5']) {
      await act(async () => {
        breakInput.props.onChangeText(badBreak);
      });
      await act(async () => {
        breakInput.props.onBlur();
      });

      const text = collectText(root.container.toJSON());
      expect(text).toContain('Break must be a whole number of minutes (0 or more).');
      expect(text).toContain('--');
    }

    const noteInput = findByA11yLabel(root.container, 'Optional shift note');
    await act(async () => {
      noteInput.props.onChangeText('x'.repeat(205));
    });

    const text = collectText(root.container.toJSON());
    expect(text).toContain('205/200');
    expect(text).toContain('Note must be 200 characters or fewer.');
  });

  it('prevents duplicate submissions on rapid double-tap while saving', async () => {
    let resolveSave!: (entry: TimesheetEntry | null) => void;
    const onSubmit = jest.fn(
      () =>
        new Promise<TimesheetEntry | null>((resolve) => {
          resolveSave = resolve;
        })
    );

    root = createRoot();
    await act(async () => {
      root?.render(<TimesheetForm onSubmit={onSubmit} />);
    });

    // Pick Start time (09:00) and End time (17:00) via the iOS modal picker.
    await act(async () => {
      press(findByA11yLabel(root!.container, 'Start time'));
    });
    await act(async () => {
      press(findByA11yLabel(root!.container, 'Confirm selection'));
    });

    await act(async () => {
      press(findByA11yLabel(root!.container, 'End time'));
    });
    await act(async () => {
      press(findByA11yLabel(root!.container, 'Confirm selection'));
    });

    let text = collectText(root.container.toJSON());
    expect(text).toContain('8h 00m');
    expect(text).toContain('8.00 hrs');

    const submitBtn = findByA11yLabel(
      root.container,
      'Submit timesheet entry'
    );

    // Fire two rapid taps in the same act batch before save resolves.
    await act(async () => {
      press(submitBtn);
      press(submitBtn);
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(collectText(root.container.toJSON())).toContain('Submitting...');

    await act(async () => {
      resolveSave({
        id: 'saved-1',
        date: '2026-12-20',
        startTime: '09:00',
        endTime: '17:00',
        breakMinutes: 0,
        status: 'Submitted',
        totalMinutes: 480,
        createdAt: '2026-12-20T05:00:00.000Z',
      });
    });

    text = collectText(root.container.toJSON());
    expect(text).toContain('Timesheet entry submitted.');
    expect(text).toContain('--');
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('loads an entry in edit mode, recalculates hours, validates, and supports Save changes and Cancel', async () => {
    const entryToEdit: TimesheetEntry = {
      id: 'edit-1',
      date: '2025-12-15',
      startTime: '09:00',
      endTime: '17:30',
      breakMinutes: 30,
      note: 'Initial shift note',
      status: 'Submitted',
      totalMinutes: 480,
      createdAt: '2025-12-15T17:35:00.000Z',
    };

    const onSubmit = jest.fn(async () => ({
      ...entryToEdit,
      breakMinutes: 60,
      note: 'Updated note',
      totalMinutes: 450,
    }));
    const onCancelEdit = jest.fn();

    const mountedRoot = createRoot();
    root = mountedRoot;
    await act(async () => {
      mountedRoot.render(
        <TimesheetForm
          onSubmit={onSubmit}
          editingEntry={entryToEdit}
          onCancelEdit={onCancelEdit}
        />
      );
    });

    let text = collectText(mountedRoot.container.toJSON());
    expect(text).toContain('Edit Shift');
    expect(text).toContain('2025-12-15');
    expect(text).toContain('09:00');
    expect(text).toContain('17:30');
    expect(text).toContain('8h 00m');
    expect(text).toContain('Save changes');
    expect(text).toContain('Cancel');

    // Update break to 60 minutes -> live total updates to 7h 30m (7.50 hrs).
    const breakInput = findByA11yLabel(
      mountedRoot.container,
      'Unpaid break in minutes'
    );
    await act(async () => {
      breakInput.props.onChangeText('60');
    });

    const noteInput = findByA11yLabel(
      mountedRoot.container,
      'Optional shift note'
    );
    await act(async () => {
      noteInput.props.onChangeText('Updated note');
    });

    text = collectText(mountedRoot.container.toJSON());
    expect(text).toContain('7h 30m');
    expect(text).toContain('7.50 hrs');

    // Cancel clears edit state without calling onSubmit.
    await act(async () => {
      press(findByA11yLabel(mountedRoot.container, 'Cancel editing entry'));
    });
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();

    // Parent clears editingEntry -> form returns to create mode.
    await act(async () => {
      mountedRoot.render(
        <TimesheetForm
          onSubmit={onSubmit}
          editingEntry={null}
          onCancelEdit={onCancelEdit}
        />
      );
    });
    expect(collectText(mountedRoot.container.toJSON())).toContain('Log Shift');

    // Re-enter edit mode, verify validation blocks invalid save, then save valid changes.
    await act(async () => {
      mountedRoot.render(
        <TimesheetForm
          onSubmit={onSubmit}
          editingEntry={entryToEdit}
          onCancelEdit={onCancelEdit}
        />
      );
    });

    await act(async () => {
      findByA11yLabel(
        mountedRoot.container,
        'Unpaid break in minutes'
      ).props.onChangeText('600');
    });
    await act(async () => {
      press(findByA11yLabel(mountedRoot.container, 'Save timesheet changes'));
    });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(collectText(mountedRoot.container.toJSON())).toContain(
      'Break must be shorter than the shift length.'
    );

    await act(async () => {
      findByA11yLabel(
        mountedRoot.container,
        'Unpaid break in minutes'
      ).props.onChangeText('60');
      findByA11yLabel(
        mountedRoot.container,
        'Optional shift note'
      ).props.onChangeText('Updated note');
    });

    await act(async () => {
      press(findByA11yLabel(mountedRoot.container, 'Save timesheet changes'));
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      date: '2025-12-15',
      startTime: '09:00',
      endTime: '17:30',
      breakMinutes: '60',
      note: 'Updated note',
    });
    expect(collectText(mountedRoot.container.toJSON())).toContain('Changes saved.');
  });
});
