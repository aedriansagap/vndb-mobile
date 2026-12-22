import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Star, StickyNote } from 'lucide-react-native';
import { UserListEntry } from '../../api/vndb';
import { SafeImage } from '../SafeImage';
import { ScaleButton } from '../animations/ScaleButton';
import { formatRatingShort } from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

export const LABEL_COLOR_MAP: Record<number, string> = {
  1: colors.info,
  2: colors.success,
  3: colors.warning,
  4: colors.error,
  5: colors.accent,
  6: colors.textMuted,
  7: colors.gold,
};

interface UserListRowProps {
  item: UserListEntry;
  onPress: (item: UserListEntry) => void;
}

export const UserListRow: React.FC<UserListRowProps> = React.memo(
  ({ item, onPress }) => {
    const vn = item.vn;
    const visibleLabels = (item.labels || []).filter((l) => l.id !== 7);
    const globalRating = formatRatingShort(vn?.rating);

    return (
      <ScaleButton
        style={styles.listItem}
        activeScale={0.98}
        onPress={() => onPress(item)}
        accessibilityLabel={`Open ${vn?.title || item.id}`}
      >
        <SafeImage
          uri={vn?.image?.thumbnail || vn?.image?.url}
          sexual={vn?.image?.sexual}
          violence={vn?.image?.violence}
          style={styles.listImage}
          compactBadge
        />
        <View style={styles.listContent}>
          <Text style={styles.listTitle} numberOfLines={2}>
            {vn?.title || item.id}
          </Text>

          {/* Status Labels */}
          {visibleLabels.length > 0 && (
            <View style={styles.itemLabelsRow}>
              {visibleLabels.slice(0, 3).map((l) => (
                <View
                  key={l.id}
                  style={[
                    styles.itemLabelBadge,
                    {
                      borderColor:
                        LABEL_COLOR_MAP[l.id] || colors.primaryBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.itemLabelText,
                      {
                        color: LABEL_COLOR_MAP[l.id] || colors.primary,
                      },
                    ]}
                  >
                    {l.label}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Scores */}
          <View style={styles.itemScoreRow}>
            {item.vote ? (
              <View style={styles.myVotePill}>
                <Text style={styles.myVoteText}>
                  My Score {(item.vote / 10).toFixed(1)}
                </Text>
              </View>
            ) : null}
            {globalRating ? (
              <View style={styles.globalScorePill}>
                <Star color={colors.gold} fill={colors.gold} size={11} />
                <Text style={styles.globalScoreText}>{globalRating}</Text>
              </View>
            ) : null}
          </View>

          {/* Notes Preview */}
          {item.notes ? (
            <View style={styles.notePreviewRow}>
              <StickyNote color={colors.textMuted} size={11} />
              <Text style={styles.notePreviewText} numberOfLines={1}>
                {item.notes}
              </Text>
            </View>
          ) : null}
        </View>
      </ScaleButton>
    );
  }
);

const styles = StyleSheet.create({
  listItem: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm + 2,
    overflow: 'hidden',
  },
  listImage: {
    width: 82,
    height: 114,
  },
  listContent: {
    flex: 1,
    padding: spacing.sm + 4,
    justifyContent: 'center',
  },
  listTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
    marginBottom: 5,
  },
  itemLabelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 6,
  },
  itemLabelBadge: {
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: borderRadius.xs,
  },
  itemLabelText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  itemScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  myVotePill: {
    backgroundColor: colors.secondaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: borderRadius.sm,
  },
  myVoteText: {
    color: colors.secondary,
    fontSize: 11.5,
    fontWeight: '800',
  },
  globalScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  globalScoreText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  notePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  notePreviewText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 11.5,
    fontStyle: 'italic',
  },
});
