import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { EntryList } from './src/components/EntryList';
import { TimesheetForm } from './src/components/TimesheetForm';
import { useTimesheets } from './src/hooks/useTimesheets';
import { colors, radii, spacing } from './src/theme';
import type { TimesheetEntry, TimesheetInput } from './src/types';

export default function App() {
  const {
    entries,
    loading,
    error,
    addEntry,
    updateEntry,
    deleteEntry,
    retrySave,
    clearError,
  } = useTimesheets();

  const [editingEntry, setEditingEntry] = useState<TimesheetEntry | null>(null);

  const handleSubmit = async (
    input: TimesheetInput
  ): Promise<TimesheetEntry | null> => {
    if (editingEntry) {
      const updated = await updateEntry(editingEntry.id, input);
      if (updated) {
        setEditingEntry(null);
      }
      return updated;
    }
    return addEntry(input);
  };

  const handleDelete = async (id: string) => {
    if (editingEntry?.id === id) {
      setEditingEntry(null);
    }
    await deleteEntry(id);
  };

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.header}>
        <Text style={styles.title}>Timesheet</Text>
        <Text style={styles.subtitle}>
          {loading
            ? 'Loading saved entries...'
            : `${entries.length} submitted ${entries.length === 1 ? 'entry' : 'entries'}`}
        </Text>
      </View>

      {error ? (
        <View accessibilityRole="alert" style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{error}</Text>
          <View style={styles.errorActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry saving entries"
              onPress={() => void retrySave()}
              style={styles.errorActionButton}
            >
              <Text style={styles.errorActionText}>Retry</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss storage error"
              onPress={clearError}
              style={styles.errorActionButton}
            >
              <Text style={styles.errorActionText}>Dismiss</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <TimesheetForm
        onSubmit={handleSubmit}
        editingEntry={editingEntry}
        onCancelEdit={() => setEditingEntry(null)}
        disabled={loading}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <EntryList
          entries={entries}
          loading={loading}
          editingEntryId={editingEntry?.id ?? null}
          onEdit={setEditingEntry}
          onDelete={handleDelete}
          listHeader={listHeader}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0,
  },
  flex: {
    flex: 1,
  },
  listHeader: {
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: colors.errorBackground,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  errorBannerText: {
    fontSize: 14,
    color: colors.error,
    lineHeight: 20,
  },
  errorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  errorActionButton: {
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
});
