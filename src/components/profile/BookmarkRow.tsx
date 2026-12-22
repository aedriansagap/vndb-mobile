import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Star, Trash2 } from 'lucide-react-native';
import { BookmarkedVN } from '../../context/BookmarksContext';
import { SafeImage } from '../SafeImage';
import { ScaleButton } from '../animations/ScaleButton';
import { hapticSelection } from '../../utils/haptics';
import {
  formatRatingShort,
  formatReleaseYear,
} from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

interface BookmarkRowProps {
  item: BookmarkedVN;
  onPress: (item: BookmarkedVN) => void;
  onRemove: (vnId: string) => void;
}

export const BookmarkRow: React.FC<BookmarkRowProps> = React.memo(
  ({ item, onPress, onRemove }) => {
    const rating = formatRatingShort(item.rating);
    const year = formatReleaseYear(item.released);
    const dev = item.developers?.[0]?.name;

    return (
      <View style={styles.bookmarkRow}>
        <ScaleButton
          style={styles.bookmarkCardMain}
          activeScale={0.98}
          onPress={() => onPress(item)}
          accessibilityLabel={`Open bookmarked visual novel ${item.title}`}
        >
          <SafeImage
            uri={item.image?.thumbnail || item.image?.url}
            sexual={item.image?.sexual}
            violence={item.image?.violence}
            style={styles.bookmarkImage}
            compactBadge
          />
          <View style={styles.bookmarkBody}>
            <Text style={styles.listTitle} numberOfLines={2}>
              {item.title}
            </Text>
            {(dev || year) && (
              <Text style={styles.bookmarkSub} numberOfLines={1}>
                {[dev, year].filter(Boolean).join(' · ')}
              </Text>
            )}
            <View style={styles.itemScoreRow}>
              {rating ? (
                <View style={styles.globalScorePill}>
                  <Star color={colors.gold} fill={colors.gold} size={11} />
                  <Text style={styles.globalScoreText}>{rating}</Text>
                </View>
              ) : null}
              <Text style={styles.bookmarkIdText}>{item.id}</Text>
            </View>
          </View>
        </ScaleButton>
        <TouchableOpacity
          style={styles.bookmarkRemoveBtn}
          onPress={() => {
            hapticSelection();
            onRemove(item.id);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item.title} from bookmarks`}
        >
          <Trash2 color={colors.textMuted} size={16} />
        </TouchableOpacity>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  bookmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm + 2,
    overflow: 'hidden',
  },
  bookmarkCardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookmarkImage: {
    width: 68,
    height: 96,
  },
  bookmarkBody: {
    flex: 1,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
  },
  listTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
    marginBottom: 5,
  },
  bookmarkSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: 6,
  },
  itemScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
  bookmarkIdText: {
    color: colors.textSubtle,
    fontSize: 11,
    fontFamily: 'monospace',
  },
  bookmarkRemoveBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
