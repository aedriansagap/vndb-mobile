import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import {
  Bookmark,
  Check,
  ChevronRight,
  Star,
  Trash2,
} from 'lucide-react-native';
import { UserLabel } from '../../api/vndb';
import { colors, spacing, borderRadius } from '../../theme/colors';

const LIST_STATUSES = [
  { id: 1, label: 'Playing', color: colors.info },
  { id: 2, label: 'Finished', color: colors.success },
  { id: 3, label: 'Stalled', color: colors.warning },
  { id: 4, label: 'Dropped', color: colors.error },
  { id: 5, label: 'Wishlist', color: colors.accent },
  { id: 6, label: 'Blacklist', color: colors.textMuted },
];

export interface MyListCardProps {
  isAuthenticated: boolean;
  hasAuthInfo: boolean;
  canWriteList: boolean;
  inUserList: boolean;
  isUpdatingList: boolean;
  listFeedback: string | null;
  userLabels: number[];
  customLabels: UserLabel[];
  userVote: number | null;
  userNotes: string;
  savedNotes: string;
  onChangeNotes: (notes: string) => void;
  onUpdateList: (vote?: number | null, labelToggle?: number) => void;
  onAdjustScore: (delta: number) => void;
  onSaveNotes: () => void;
  onDeleteFromList: () => void;
  onOpenProfile: () => void;
}

export const MyListCard: React.FC<MyListCardProps> = ({
  isAuthenticated,
  hasAuthInfo,
  canWriteList,
  inUserList,
  isUpdatingList,
  listFeedback,
  userLabels,
  customLabels,
  userVote,
  userNotes,
  savedNotes,
  onChangeNotes,
  onUpdateList,
  onAdjustScore,
  onSaveNotes,
  onDeleteFromList,
  onOpenProfile,
}) => {
  if (!isAuthenticated) {
    return (
      <TouchableOpacity
        style={styles.signInBanner}
        activeOpacity={0.85}
        onPress={onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel="Connect your VNDB token in Profile"
      >
        <Bookmark color={colors.primary} size={18} />
        <View style={{ flex: 1 }}>
          <Text style={styles.signInBannerTitle}>Track this Visual Novel</Text>
          <Text style={styles.signInBannerSub}>
            Connect your VNDB token in Profile to rate, label & add notes.
          </Text>
        </View>
        <ChevronRight color={colors.textMuted} size={18} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.cardTitleRow}>
          <Bookmark color={colors.primary} size={17} />
          <Text style={styles.cardTitle}>My List</Text>
          {hasAuthInfo && !canWriteList && (
            <Text style={styles.readOnlyBadge}>Read-only</Text>
          )}
        </View>
        <View style={styles.cardHeaderRight}>
          {listFeedback ? (
            <Text style={styles.feedbackText}>{listFeedback}</Text>
          ) : null}
          {inUserList && canWriteList && (
            <TouchableOpacity
              onPress={onDeleteFromList}
              disabled={isUpdatingList}
              style={styles.deleteIconBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Remove visual novel from list"
            >
              <Trash2 color={colors.error} size={16} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Text style={styles.controlLabel}>Status</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
      >
        {LIST_STATUSES.map((st) => {
          const active = userLabels.includes(st.id);
          return (
            <TouchableOpacity
              key={st.id}
              style={[
                styles.statusPill,
                active && {
                  backgroundColor: st.color,
                  borderColor: st.color,
                },
              ]}
              onPress={() => onUpdateList(undefined, st.id)}
              disabled={isUpdatingList || !canWriteList}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled: isUpdatingList || !canWriteList }}
              accessibilityLabel={`Status ${st.label}`}
            >
              <Text
                style={[
                  styles.statusPillText,
                  active && styles.statusPillTextActive,
                ]}
              >
                {st.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {customLabels.length > 0 && (
        <>
          <Text style={styles.controlLabel}>Custom Labels</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {customLabels.map((lbl) => {
              const active = userLabels.includes(lbl.id);
              return (
                <TouchableOpacity
                  key={lbl.id}
                  style={[
                    styles.statusPill,
                    active && {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                    },
                  ]}
                  onPress={() => onUpdateList(undefined, lbl.id)}
                  disabled={isUpdatingList || !canWriteList}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled: isUpdatingList || !canWriteList }}
                  accessibilityLabel={`Custom label ${lbl.label}`}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      active && styles.statusPillTextActive,
                    ]}
                  >
                    {lbl.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      )}

      <View style={styles.scoreHeaderRow}>
        <Text style={[styles.controlLabel, { marginTop: 0, marginBottom: 0 }]}>
          Your Score
        </Text>
        {userVote !== null && (
          <View style={styles.exactScoreBadge}>
            <Star color={colors.secondary} fill={colors.secondary} size={11} />
            <Text style={styles.exactScoreText}>
              {(userVote / 10).toFixed(1)} / 10
            </Text>
          </View>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
      >
        <TouchableOpacity
          style={[
            styles.scorePill,
            userVote === null && styles.scorePillActive,
          ]}
          onPress={() => onUpdateList(null, undefined)}
          disabled={isUpdatingList || !canWriteList}
          accessibilityRole="button"
          accessibilityState={{ selected: userVote === null, disabled: isUpdatingList || !canWriteList }}
          accessibilityLabel="Clear score"
        >
          <Text
            style={[
              styles.scorePillText,
              userVote === null && styles.scorePillTextActive,
            ]}
          >
            None
          </Text>
        </TouchableOpacity>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
          const apiVote = score * 10;
          const isExact = userVote === apiVote;
          const isBucket =
            userVote !== null &&
            !isExact &&
            Math.floor(userVote / 10) === score;
          return (
            <TouchableOpacity
              key={score}
              style={[
                styles.scorePill,
                isExact && styles.scorePillActive,
                isBucket && styles.scorePillPartial,
              ]}
              onPress={() => onUpdateList(apiVote, undefined)}
              disabled={isUpdatingList || !canWriteList}
              accessibilityRole="button"
              accessibilityState={{ selected: isExact, disabled: isUpdatingList || !canWriteList }}
              accessibilityLabel={`Rate ${score} out of 10`}
            >
              <Text
                style={[
                  styles.scorePillText,
                  isExact && styles.scorePillTextActive,
                  isBucket && styles.scorePillTextPartial,
                ]}
              >
                {score}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {canWriteList && userVote !== null && (
        <View style={styles.fineTuneRow}>
          <Text style={styles.fineTuneLabel}>Fine-tune</Text>
          <View style={styles.fineTuneControls}>
            {(
              [
                { delta: -5, label: '−0.5', a11y: 'Decrease score by 0.5' },
                { delta: -1, label: '−0.1', a11y: 'Decrease score by 0.1' },
                { delta: 1, label: '+0.1', a11y: 'Increase score by 0.1' },
                { delta: 5, label: '+0.5', a11y: 'Increase score by 0.5' },
              ] as const
            ).map((step) => {
              const disabled =
                isUpdatingList ||
                (step.delta < 0 && userVote <= 10) ||
                (step.delta > 0 && userVote >= 100);
              return (
                <TouchableOpacity
                  key={step.label}
                  style={[
                    styles.fineTuneBtn,
                    disabled && styles.fineTuneBtnDisabled,
                  ]}
                  onPress={() => onAdjustScore(step.delta)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ disabled }}
                  accessibilityLabel={step.a11y}
                >
                  <Text
                    style={[
                      styles.fineTuneBtnText,
                      disabled && styles.fineTuneBtnTextDisabled,
                    ]}
                  >
                    {step.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Personal Notes */}
      <Text style={styles.controlLabel}>Personal Notes</Text>
      <View style={styles.notesRow}>
        <TextInput
          style={styles.notesInput}
          placeholder="Add personal thoughts, route progress..."
          placeholderTextColor={colors.textSubtle}
          value={userNotes}
          onChangeText={onChangeNotes}
          multiline
          editable={canWriteList}
        />
        {userNotes.trim() !== savedNotes && canWriteList && (
          <TouchableOpacity
            style={styles.saveNotesBtn}
            onPress={onSaveNotes}
            disabled={isUpdatingList}
            accessibilityRole="button"
            accessibilityLabel="Save personal notes"
          >
            <Check color="#FFF" size={16} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  readOnlyBadge: {
    color: colors.warning,
    backgroundColor: colors.warningMuted,
    fontSize: 10.5,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
    overflow: 'hidden',
  },
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  feedbackText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  deleteIconBtn: {
    padding: 5,
    backgroundColor: colors.errorMuted,
    borderRadius: borderRadius.sm,
  },
  controlLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: spacing.sm + 2,
    marginBottom: spacing.xs + 2,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusPill: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
  },
  statusPillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  statusPillTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  scoreHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm + 2,
    marginBottom: spacing.xs + 2,
  },
  exactScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryMuted,
    borderWidth: 1,
    borderColor: colors.secondaryBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: borderRadius.round,
  },
  exactScoreText: {
    color: colors.secondary,
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  scorePill: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 40,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
    alignItems: 'center',
  },
  scorePillActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  scorePillPartial: {
    backgroundColor: colors.secondaryMuted,
    borderColor: colors.secondaryBorder,
  },
  scorePillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  scorePillTextActive: {
    color: '#09090F',
    fontWeight: '900',
  },
  scorePillTextPartial: {
    color: colors.secondary,
    fontWeight: '800',
  },
  fineTuneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  fineTuneLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fineTuneControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fineTuneBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.sm,
  },
  fineTuneBtnDisabled: {
    opacity: 0.35,
  },
  fineTuneBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  fineTuneBtnTextDisabled: {
    color: colors.textSubtle,
  },
  notesRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  notesInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: 13.5,
    minHeight: 42,
  },
  saveNotesBtn: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  signInBannerTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  signInBannerSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
});
