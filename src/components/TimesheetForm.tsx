import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  calculateTotalMinutes,
  formatDateParts,
  formatDecimalHours,
  formatDuration,
  getTodayDateString,
  parseBreakMinutes,
  parseDateParts,
  parseTime,
} from '../lib/time';
import { MAX_NOTE_LENGTH, validateTimesheet } from '../lib/validation';
import { colors, radii, spacing } from '../theme';
import type { TimesheetEntry, TimesheetInput } from '../types';

type TimesheetFormProps = {
  onSubmit: (input: TimesheetInput) => Promise<TimesheetEntry | null>;
  editingEntry?: TimesheetEntry | null;
  onCancelEdit?: () => void;
  disabled?: boolean;
};

type FormValues = {
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: string;
  note: string;
};

type FieldName = keyof FormValues;
type PickerField = 'date' | 'startTime' | 'endTime';

function createInitialValues(): FormValues {
  return {
    date: getTodayDateString(),
    startTime: '',
    endTime: '',
    breakMinutes: '0',
    note: '',
  };
}

function valuesFromEntry(entry: TimesheetEntry): FormValues {
  return {
    date: entry.date,
    startTime: entry.startTime,
    endTime: entry.endTime,
    breakMinutes: String(entry.breakMinutes),
    note: entry.note ?? '',
  };
}

function buildPickerDate(
  field: PickerField,
  values: FormValues
): Date {
  const parts = parseDateParts(values.date);
  const now = new Date();
  const year = parts?.year ?? now.getFullYear();
  const monthIndex = (parts?.month ?? now.getMonth() + 1) - 1;
  const day = parts?.day ?? now.getDate();

  if (field === 'date') {
    // Local noon avoids DST edge shifts when converting between YYYY-MM-DD and Date.
    return new Date(year, monthIndex, day, 12, 0, 0, 0);
  }

  let totalMinutes: number;
  if (field === 'startTime') {
    totalMinutes = parseTime(values.startTime) ?? 9 * 60;
  } else {
    const existingEnd = parseTime(values.endTime);
    if (existingEnd !== null) {
      totalMinutes = existingEnd;
    } else {
      const startMin = parseTime(values.startTime);
      totalMinutes =
        startMin !== null && startMin >= 17 * 60
          ? Math.min(startMin + 60, 23 * 60 + 59)
          : 17 * 60;
    }
  }

  return new Date(
    year,
    monthIndex,
    day,
    Math.floor(totalMinutes / 60),
    totalMinutes % 60,
    0,
    0
  );
}

function formatPickerValue(field: PickerField, selected: Date): string {
  if (field === 'date') {
    return formatDateParts(
      selected.getFullYear(),
      selected.getMonth() + 1,
      selected.getDate()
    );
  }
  const hours = String(selected.getHours()).padStart(2, '0');
  const minutes = String(selected.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function getPickerTitle(field: PickerField): string {
  switch (field) {
    case 'date':
      return 'Select Date';
    case 'startTime':
      return 'Select Start Time';
    case 'endTime':
      return 'Select End Time';
  }
}

export function TimesheetForm({
  onSubmit,
  editingEntry = null,
  onCancelEdit,
  disabled = false,
}: TimesheetFormProps) {
  const [values, setValues] = useState<FormValues>(createInitialValues);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [activePicker, setActivePicker] = useState<PickerField | null>(null);
  const [pickerDate, setPickerDate] = useState<Date>(() => new Date());

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittingRef = useRef(false);
  const androidPickerModeRef = useRef<'date' | 'time' | null>(null);
  const prevEditingIdRef = useRef<string | null>(editingEntry?.id ?? null);
  const isEditing = editingEntry !== null;

  useEffect(() => {
    const currentId = editingEntry?.id ?? null;
    if (editingEntry) {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
        successTimerRef.current = null;
      }
      setSuccessMessage(null);
      setValues(valuesFromEntry(editingEntry));
      setTouched({});
      setSubmittedOnce(false);
      setActivePicker(null);
    } else if (prevEditingIdRef.current !== null) {
      setValues(createInitialValues());
      setTouched({});
      setSubmittedOnce(false);
      setActivePicker(null);
    }
    prevEditingIdRef.current = currentId;
  }, [editingEntry]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
      if (Platform.OS === 'android' && androidPickerModeRef.current) {
        const openMode = androidPickerModeRef.current;
        androidPickerModeRef.current = null;
        void DateTimePickerAndroid.dismiss(openMode).catch(() => {});
      }
    };
  }, []);

  const clearSuccessFeedback = () => {
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
    setSuccessMessage(null);
  };

  const markTouched = (field: FieldName) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const updateField = (field: FieldName, nextValue: string) => {
    clearSuccessFeedback();
    setValues((prev) => ({ ...prev, [field]: nextValue }));
  };

  const openPicker = (field: PickerField) => {
    if (disabled || submittingRef.current) {
      return;
    }
    Keyboard.dismiss();
    clearSuccessFeedback();
    const initialDate = buildPickerDate(field, values);

    if (Platform.OS === 'android') {
      if (androidPickerModeRef.current !== null) {
        return;
      }
      const mode: 'date' | 'time' = field === 'date' ? 'date' : 'time';
      androidPickerModeRef.current = mode;
      DateTimePickerAndroid.open({
        value: initialDate,
        mode,
        display: 'default',
        is24Hour: true,
        onValueChange: (_event, selectedDate) => {
          androidPickerModeRef.current = null;
          updateField(field, formatPickerValue(field, selectedDate));
          markTouched(field);
        },
        onDismiss: () => {
          androidPickerModeRef.current = null;
          markTouched(field);
        },
        onError: () => {
          androidPickerModeRef.current = null;
        },
      });
      return;
    }

    setPickerDate(initialDate);
    setActivePicker(field);
  };

  const handlePickerDismiss = () => {
    if (!activePicker) {
      return;
    }
    const field = activePicker;
    setActivePicker(null);
    markTouched(field);
  };

  const handleIosPickerChange = (
    _event: DateTimePickerChangeEvent,
    selectedDate?: Date
  ) => {
    if (selectedDate) {
      setPickerDate(selectedDate);
    }
  };

  const handleIosPickerConfirm = () => {
    if (!activePicker) {
      return;
    }
    const field = activePicker;
    setActivePicker(null);
    updateField(field, formatPickerValue(field, pickerDate));
    markTouched(field);
  };

  const validation = validateTimesheet(values);
  const parsedBreak = parseBreakMinutes(values.breakMinutes);
  const liveTotalMinutes =
    validation.valid && parsedBreak !== null
      ? calculateTotalMinutes(
          values.startTime.trim(),
          values.endTime.trim(),
          parsedBreak
        )
      : 0;
  const hasValidTotal = validation.valid && liveTotalMinutes > 0;

  const getFieldError = (field: FieldName): string | undefined => {
    if (!submittedOnce && !touched[field]) {
      return undefined;
    }
    return validation.errors[field];
  };

  const handleSubmit = async () => {
    if (disabled || submittingRef.current) {
      return;
    }

    Keyboard.dismiss();
    setSubmittedOnce(true);

    if (!validation.valid) {
      clearSuccessFeedback();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await onSubmit({
        date: values.date,
        startTime: values.startTime,
        endTime: values.endTime,
        breakMinutes: values.breakMinutes,
        note: values.note,
      });

      if (created) {
        setValues(createInitialValues());
        setTouched({});
        setSubmittedOnce(false);
        setSuccessMessage(
          isEditing ? 'Changes saved.' : 'Timesheet entry submitted.'
        );
        if (successTimerRef.current) {
          clearTimeout(successTimerRef.current);
        }
        successTimerRef.current = setTimeout(() => {
          setSuccessMessage(null);
          successTimerRef.current = null;
        }, 3000);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCancelEdit = () => {
    if (submittingRef.current) {
      return;
    }
    Keyboard.dismiss();
    clearSuccessFeedback();
    setValues(createInitialValues());
    setTouched({});
    setSubmittedOnce(false);
    setActivePicker(null);
    onCancelEdit?.();
  };

  const dateError = getFieldError('date');
  const startError = getFieldError('startTime');
  const endError = getFieldError('endTime');
  const breakError = getFieldError('breakMinutes');
  const noteError = getFieldError('note');
  const noteLength = values.note.length;

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>
        {isEditing ? 'Edit Shift' : 'Log Shift'}
      </Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Date *</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Shift date"
          accessibilityHint="Opens date picker"
          accessibilityValue={{ text: values.date }}
          onPress={() => openPicker('date')}
          style={({ pressed }) => [
            styles.pressableField,
            dateError ? styles.inputError : undefined,
            pressed ? styles.fieldPressed : undefined,
          ]}
        >
          <Text style={styles.fieldValueText}>{values.date}</Text>
          <Text style={styles.fieldActionText}>Change</Text>
        </Pressable>
        {dateError ? <Text style={styles.errorText}>{dateError}</Text> : null}
      </View>

      <View style={styles.row}>
        <View style={[styles.fieldGroup, styles.halfColumn]}>
          <Text style={styles.label}>Start time *</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start time"
            accessibilityHint="Opens time picker"
            accessibilityValue={{
              text: values.startTime || 'Not set',
            }}
            onPress={() => openPicker('startTime')}
            style={({ pressed }) => [
              styles.pressableField,
              startError ? styles.inputError : undefined,
              pressed ? styles.fieldPressed : undefined,
            ]}
          >
            <Text
              style={
                values.startTime ? styles.fieldValueText : styles.placeholderText
              }
            >
              {values.startTime || 'Select'}
            </Text>
          </Pressable>
          {startError ? (
            <Text style={styles.errorText}>{startError}</Text>
          ) : null}
        </View>

        <View style={[styles.fieldGroup, styles.halfColumn]}>
          <Text style={styles.label}>End time *</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="End time"
            accessibilityHint="Opens time picker"
            accessibilityValue={{
              text: values.endTime || 'Not set',
            }}
            onPress={() => openPicker('endTime')}
            style={({ pressed }) => [
              styles.pressableField,
              endError ? styles.inputError : undefined,
              pressed ? styles.fieldPressed : undefined,
            ]}
          >
            <Text
              style={
                values.endTime ? styles.fieldValueText : styles.placeholderText
              }
            >
              {values.endTime || 'Select'}
            </Text>
          </Pressable>
          {endError ? <Text style={styles.errorText}>{endError}</Text> : null}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Unpaid break (minutes) *</Text>
        <TextInput
          accessibilityLabel="Unpaid break in minutes"
          accessibilityHint="Enter whole minutes, 0 for no break"
          value={values.breakMinutes}
          onChangeText={(text) => updateField('breakMinutes', text)}
          onBlur={() => markTouched('breakMinutes')}
          keyboardType="number-pad"
          returnKeyType="done"
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          editable={!disabled && !submitting}
          style={[
            styles.textInput,
            breakError ? styles.inputError : undefined,
          ]}
        />
        {breakError ? <Text style={styles.errorText}>{breakError}</Text> : null}
      </View>

      <View style={styles.fieldGroup}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>Note (optional)</Text>
          <Text
            style={[
              styles.counterText,
              noteLength > MAX_NOTE_LENGTH ? styles.counterErrorText : undefined,
            ]}
          >
            {noteLength}/{MAX_NOTE_LENGTH}
          </Text>
        </View>
        <TextInput
          accessibilityLabel="Optional shift note"
          value={values.note}
          onChangeText={(text) => {
            updateField('note', text);
            if (text.length > MAX_NOTE_LENGTH) {
              markTouched('note');
            }
          }}
          onBlur={() => markTouched('note')}
          multiline
          textAlignVertical="top"
          placeholder="Add shift details or tasks..."
          placeholderTextColor={colors.textMuted}
          editable={!disabled && !submitting}
          style={[
            styles.textInput,
            styles.noteInput,
            noteError ? styles.inputError : undefined,
          ]}
        />
        {noteError ? <Text style={styles.errorText}>{noteError}</Text> : null}
      </View>

      <View
        accessible
        accessibilityLabel={
          hasValidTotal
            ? `Total hours: ${formatDuration(liveTotalMinutes)}, ${formatDecimalHours(liveTotalMinutes)} decimal hours`
            : 'Total hours: not yet valid'
        }
        style={styles.totalCard}
      >
        <View>
          <Text style={styles.totalLabel}>Total hours</Text>
          <Text style={styles.totalSubtext}>
            {hasValidTotal
              ? `${formatDecimalHours(liveTotalMinutes)} hrs`
              : 'Select start, end & break'}
          </Text>
        </View>
        <Text style={styles.totalValue}>
          {hasValidTotal ? formatDuration(liveTotalMinutes) : '--'}
        </Text>
      </View>

      {successMessage ? (
        <View
          accessibilityLiveRegion="polite"
          style={styles.successBanner}
        >
          <Text style={styles.successText}>{successMessage}</Text>
        </View>
      ) : null}

      <View style={isEditing ? styles.buttonRow : undefined}>
        {isEditing ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel editing entry"
            accessibilityState={{ disabled: disabled || submitting }}
            disabled={disabled || submitting}
            onPress={handleCancelEdit}
            style={({ pressed }) => [
              styles.cancelButton,
              disabled || submitting ? styles.submitButtonDisabled : undefined,
              pressed && !(disabled || submitting)
                ? styles.cancelButtonPressed
                : undefined,
            ]}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isEditing ? 'Save timesheet changes' : 'Submit timesheet entry'
          }
          accessibilityState={{ disabled: disabled || submitting }}
          disabled={disabled || submitting}
          onPress={() => void handleSubmit()}
          style={({ pressed }) => [
            styles.submitButton,
            isEditing ? styles.submitButtonFlex : undefined,
            disabled || submitting ? styles.submitButtonDisabled : undefined,
            pressed && !(disabled || submitting)
              ? styles.submitButtonPressed
              : undefined,
          ]}
        >
          <Text style={styles.submitButtonText}>
            {submitting
              ? isEditing
                ? 'Saving...'
                : 'Submitting...'
              : isEditing
                ? 'Save changes'
                : 'Submit Entry'}
          </Text>
        </Pressable>
      </View>

      {Platform.OS === 'ios' ? (
        <Modal
          visible={activePicker !== null}
          transparent
          animationType="slide"
          onRequestClose={handlePickerDismiss}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close picker"
              style={styles.modalDismissArea}
              onPress={handlePickerDismiss}
            />
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel selection"
                  onPress={handlePickerDismiss}
                  style={styles.modalHeaderButton}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.modalTitle}>
                  {activePicker ? getPickerTitle(activePicker) : ''}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm selection"
                  onPress={handleIosPickerConfirm}
                  style={styles.modalHeaderButton}
                >
                  <Text style={styles.modalDoneText}>Done</Text>
                </Pressable>
              </View>
              {activePicker !== null ? (
                <DateTimePicker
                  value={pickerDate}
                  mode={activePicker === 'date' ? 'date' : 'time'}
                  display="spinner"
                  themeVariant="light"
                  style={styles.iosPicker}
                  onValueChange={handleIosPickerChange}
                />
              ) : null}
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfColumn: {
    flex: 1,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  counterText: {
    fontSize: 12,
    color: colors.textMuted,
  },
  counterErrorText: {
    color: colors.error,
    fontWeight: '600',
  },
  pressableField: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldPressed: {
    borderColor: colors.borderFocused,
    backgroundColor: colors.primaryTint,
  },
  fieldValueText: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  placeholderText: {
    fontSize: 16,
    color: colors.textMuted,
  },
  fieldActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  textInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
    color: colors.textPrimary,
  },
  noteInput: {
    minHeight: 84,
    maxHeight: 160,
    paddingTop: spacing.md,
  },
  inputError: {
    borderColor: colors.borderError,
  },
  errorText: {
    fontSize: 13,
    color: colors.error,
    lineHeight: 18,
  },
  totalCard: {
    backgroundColor: colors.primaryTint,
    borderRadius: radii.md,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  totalSubtext: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
  },
  successBanner: {
    backgroundColor: colors.successBackground,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  successText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.success,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cancelButton: {
    minHeight: 48,
    minWidth: 100,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  cancelButtonPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  submitButton: {
    minHeight: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  submitButtonFlex: {
    flex: 1,
  },
  submitButtonPressed: {
    backgroundColor: colors.primaryPressed,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textInverse,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalDismissArea: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingBottom: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalHeaderButton: {
    minHeight: 44,
    minWidth: 64,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalCancelText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  modalDoneText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  iosPicker: {
    alignSelf: 'center',
  },
});
