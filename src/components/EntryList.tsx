import { useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SectionList,
  type SectionListData,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  formatDecimalHours,
  formatDisplayDate,
  formatDuration,
} from '../lib/time';
import { formatWeekRangeLabel, groupByWeek } from '../lib/weeks';
import { colors, radii, spacing } from '../theme';
import type { TimesheetEntry } from '../types';

type EntryListProps = {
  entries: readonly TimesheetEntry[];
  loading: boolean;
  editingEntryId?: string | null;
  onEdit: (entry: TimesheetEntry) => void;
  onDelete: (id: string) => void | Promise<unknown>;
  listHeader?: ReactElement;
};

type WeekSection = {
  key: string;
  weekStart: string;
  weekEnd: string;
  totalMinutes: number;
  data: TimesheetEntry[];
};

export function EntryList({
  entries,
  loading,
  editingEntryId = null,
  onEdit,
  onDelete,
  listHeader,
}: EntryListProps) {
  const listRef = useRef<SectionList<TimesheetEntry, WeekSection>>(null);

  const sections = useMemo<WeekSection[]>(() => {
    return groupByWeek(entries).map((group) => ({
      key: group.weekStart,
      weekStart: group.weekStart,
      weekEnd: group.weekEnd,
      totalMinutes: group.totalMinutes,
      data: group.entries,
    }));
  }, [entries]);

  const handleEditPress = (entry: TimesheetEntry) => {
    onEdit(entry);
    listRef.current?.getScrollResponder()?.scrollTo?.({ y: 0, animated: true });
  };

  const handleDeletePress = (entry: TimesheetEntry) => {
    const displayDate = formatDisplayDate(entry.date);
    Alert.alert(
      'Delete Entry',
      `Delete ${displayDate} (${entry.startTime} – ${entry.endTime})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void onDelete(entry.id);
          },
        },
      ]
    );
  };

  const renderSectionHeader = ({
    section,
  }: {
    section: SectionListData<TimesheetEntry, WeekSection>;
  }) => {
    const weekLabel = formatWeekRangeLabel(section.weekStart, section.weekEnd);
    const totalLabel = formatDuration(section.totalMinutes);
    const decimalLabel = `${formatDecimalHours(section.totalMinutes)} hrs`;

    return (
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${weekLabel}, weekly total ${totalLabel}, ${decimalLabel}`}
        style={styles.weekHeader}
      >
        <Text style={styles.weekTitle}>{weekLabel}</Text>
        <View style={styles.weekTotalColumn}>
          <Text style={styles.weekTotalPrimary}>{totalLabel}</Text>
          <Text style={styles.weekTotalSecondary}>{decimalLabel}</Text>
        </View>
      </View>
    );
  };

  const renderItem = ({ item }: { item: TimesheetEntry }) => {
    const displayDate = formatDisplayDate(item.date);
    const totalLabel = formatDuration(item.totalMinutes);
    const decimalLabel = `${formatDecimalHours(item.totalMinutes)} hrs`;
    const isEditing = item.id === editingEntryId;

    return (
      <View
        style={[
          styles.entryCard,
          isEditing ? styles.entryCardEditing : undefined,
        ]}
      >
        <View style={styles.entryTopRow}>
          <Text style={styles.entryDate}>{displayDate}</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>

        <View style={styles.entryMiddleRow}>
          <View style={styles.entryDetails}>
            <Text style={styles.timeRange}>
              {`${item.startTime} – ${item.endTime}`}
            </Text>
            <Text style={styles.breakText}>
              {`Break: ${item.breakMinutes}m`}
            </Text>
          </View>

          <View style={styles.entryTotalColumn}>
            <Text style={styles.entryTotalPrimary}>{totalLabel}</Text>
            <Text style={styles.entryTotalSecondary}>{decimalLabel}</Text>
          </View>
        </View>

        {item.note ? (
          <Text numberOfLines={2} style={styles.noteText}>
            {item.note}
          </Text>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit entry for ${displayDate} ${item.startTime} to ${item.endTime}`}
            onPress={() => handleEditPress(item)}
            style={({ pressed }) => [
              styles.actionButton,
              styles.editButton,
              pressed ? styles.editButtonPressed : undefined,
            ]}
          >
            <Text style={styles.editButtonText}>
              {isEditing ? 'Editing' : 'Edit'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete entry for ${displayDate} ${item.startTime} to ${item.endTime}`}
            onPress={() => handleDeletePress(item)}
            style={({ pressed }) => [
              styles.actionButton,
              styles.deleteButton,
              pressed ? styles.deleteButtonPressed : undefined,
            ]}
          >
            <Text style={styles.deleteButtonText}>Delete</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const emptyComponent = loading ? (
    <View style={styles.stateCard}>
      <ActivityIndicator size="small" color={colors.primary} />
      <Text style={styles.stateTitle}>Loading saved entries...</Text>
    </View>
  ) : (
    <View style={styles.stateCard}>
      <Text style={styles.stateTitle}>No timesheet entries yet</Text>
      <Text style={styles.stateSubtitle}>
        Log your first shift above and it will appear here with your weekly
        total.
      </Text>
    </View>
  );

  return (
    <SectionList<TimesheetEntry, WeekSection>
      ref={listRef}
      sections={sections}
      extraData={editingEntryId}
      keyExtractor={(item) => item.id}
      renderSectionHeader={renderSectionHeader}
      renderItem={renderItem}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={emptyComponent}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  weekTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  weekTotalColumn: {
    alignItems: 'flex-end',
  },
  weekTotalPrimary: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  weekTotalSecondary: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  entryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  entryCardEditing: {
    borderColor: colors.borderFocused,
    backgroundColor: colors.primaryTint,
  },
  entryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  entryDate: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statusBadge: {
    backgroundColor: colors.successBackground,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
  },
  entryMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  entryDetails: {
    flex: 1,
    gap: 2,
  },
  timeRange: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  breakText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  entryTotalColumn: {
    alignItems: 'flex-end',
  },
  entryTotalPrimary: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  entryTotalSecondary: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  noteText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  actionButton: {
    minHeight: 44,
    minWidth: 76,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: {
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  editButtonPressed: {
    backgroundColor: colors.primaryTint,
    borderColor: colors.borderFocused,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  deleteButton: {
    borderColor: colors.errorBorder,
    backgroundColor: colors.errorBackground,
  },
  deleteButtonPressed: {
    opacity: 0.8,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  stateTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
