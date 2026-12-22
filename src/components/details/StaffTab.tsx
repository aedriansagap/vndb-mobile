import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { VNDetail } from '../../api/vndb';
import { hapticSelection } from '../../utils/haptics';
import {
  formatStaffRole,
  getStaffRoleOrder,
} from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';
import { VoiceActorInfo } from './CharactersTab';

export interface StaffTabProps {
  staff: NonNullable<VNDetail['staff']>;
  va: NonNullable<VNDetail['va']>;
  loading: boolean;
  onOpenStaff: (staff: {
    id: string;
    name: string;
    original?: string | null;
  }) => void;
  onOpenVoiceActorCharacter: (
    characterId: string,
    voiceActors: VoiceActorInfo[]
  ) => void;
}

export const StaffTab: React.FC<StaffTabProps> = ({
  staff,
  va,
  loading,
  onOpenStaff,
  onOpenVoiceActorCharacter,
}) => {
  const [showAllVa, setShowAllVa] = useState(false);

  const groupedStaff = useMemo(() => {
    const groups: Record<string, NonNullable<VNDetail['staff']>> = {};
    staff.forEach((s) => {
      const roleKey = s.role || 'staff';
      if (!groups[roleKey]) groups[roleKey] = [];
      const dup = groups[roleKey].some(
        (x) => x.id === s.id && (x.note || '') === (s.note || '')
      );
      if (!dup) groups[roleKey].push(s);
    });
    return Object.entries(groups).sort(
      ([roleA], [roleB]) => getStaffRoleOrder(roleA) - getStaffRoleOrder(roleB)
    );
  }, [staff]);

  const visibleVa = showAllVa ? va : va.slice(0, 40);

  return (
    <View style={styles.tabContent}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : groupedStaff.length === 0 && va.length === 0 ? (
        <Text style={styles.emptyText}>No staff credits listed.</Text>
      ) : (
        <>
          {groupedStaff.map(([role, members]) => (
            <View key={role} style={styles.staffGroup}>
              <Text style={styles.staffRoleTitle}>
                {formatStaffRole(role)} ({members.length})
              </Text>
              <View style={styles.card}>
                {members.map((m, idx) => (
                  <TouchableOpacity
                    key={`${m.id}-${idx}`}
                    style={[
                      styles.staffRow,
                      idx === members.length - 1 && { borderBottomWidth: 0 },
                    ]}
                    activeOpacity={0.75}
                    onPress={() => {
                      hapticSelection();
                      onOpenStaff({
                        id: m.id,
                        name: m.name,
                        original: m.original,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Open staff profile for ${m.name}`}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.staffName}>{m.name}</Text>
                      {m.original ? (
                        <Text style={styles.staffOriginal}>{m.original}</Text>
                      ) : null}
                    </View>
                    {m.note ? (
                      <Text style={styles.staffNote} numberOfLines={2}>
                        {m.note}
                      </Text>
                    ) : null}
                    <ChevronRight color={colors.textSubtle} size={15} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}

          {va.length > 0 && (
            <View style={styles.staffGroup}>
              <Text style={styles.staffRoleTitle}>
                Voice Cast ({va.length})
              </Text>
              <View style={styles.card}>
                {visibleVa.map((entry, idx) => (
                  <View
                    key={`${entry.character.id}-${entry.staff.id}-${idx}`}
                    style={[
                      styles.staffRow,
                      idx === visibleVa.length - 1 && {
                        borderBottomWidth: 0,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      activeOpacity={0.75}
                      onPress={() => {
                        hapticSelection();
                        onOpenVoiceActorCharacter(entry.character.id, [
                          {
                            id: entry.staff.id,
                            name: entry.staff.name,
                            original: entry.staff.original,
                            note: entry.note,
                          },
                        ]);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Open character ${entry.character.name}`}
                    >
                      <Text style={styles.staffName}>
                        {entry.character.name}
                      </Text>
                      {entry.note ? (
                        <Text style={styles.staffOriginal}>{entry.note}</Text>
                      ) : null}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.vaBtn}
                      activeOpacity={0.75}
                      onPress={() => {
                        hapticSelection();
                        onOpenStaff({
                          id: entry.staff.id,
                          name: entry.staff.name,
                          original: entry.staff.original,
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Open voice actor ${entry.staff.name}`}
                    >
                      <Text style={styles.vaName}>{entry.staff.name}</Text>
                      {entry.staff.original ? (
                        <Text style={styles.staffOriginal}>
                          {entry.staff.original}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
              {va.length > 40 && (
                <TouchableOpacity
                  style={styles.loadMoreBtn}
                  onPress={() => setShowAllVa((prev) => !prev)}
                >
                  <Text style={styles.loadMoreText}>
                    {showAllVa
                      ? 'Show Fewer Voice Actors'
                      : `Show All ${va.length} Voice Actors`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  tabContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  staffGroup: {
    marginBottom: spacing.md,
  },
  staffRoleTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
  staffRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  staffName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  staffOriginal: {
    color: colors.textMuted,
    fontSize: 11.5,
    marginTop: 1,
  },
  staffNote: {
    color: colors.textSecondary,
    fontSize: 12,
    maxWidth: '40%',
    textAlign: 'right',
  },
  vaBtn: {
    alignItems: 'flex-end',
    paddingLeft: spacing.sm,
  },
  vaName: {
    color: colors.accent,
    fontSize: 13.5,
    fontWeight: '700',
  },
  loadMoreBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  loadMoreText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
});
