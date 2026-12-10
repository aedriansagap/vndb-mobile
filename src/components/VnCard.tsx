import React, { useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Clock, Star } from 'lucide-react-native';
import { ScaleButton } from './animations/ScaleButton';
import { SafeImage } from './SafeImage';
import { VN } from '../api/vndb';
import {
  formatLengthBadge,
  formatRatingShort,
  formatReleaseYear,
} from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

interface VnCardProps {
  vn: VN;
  index?: number;
  onPress?: () => void;
  onPressVn?: (vn: VN) => void;
}

const VnCardInner: React.FC<VnCardProps> = ({ vn, onPress, onPressVn }) => {
  const ratingText = formatRatingShort(vn.rating);
  const year = formatReleaseYear(vn.released);
  const lengthBadge = formatLengthBadge(vn.length, vn.length_minutes);
  const devName = vn.developers?.[0]?.name;

  const handlePress = useCallback(() => {
    if (onPressVn) {
      onPressVn(vn);
    } else if (onPress) {
      onPress();
    }
  }, [onPressVn, onPress, vn]);

  return (
    <View style={styles.containerWrapper}>
      <ScaleButton style={styles.card} onPress={handlePress}>
        <SafeImage
          uri={vn.image?.thumbnail || vn.image?.url}
          sexual={vn.image?.sexual}
          violence={vn.image?.violence}
          style={styles.image}
          compactBadge
          placeholderLabel="No Cover"
        />

        {/* Top badges */}
        <View style={styles.topBadges} pointerEvents="none">
          {ratingText ? (
            <View style={styles.ratingBadge}>
              <Star color={colors.gold} fill={colors.gold} size={11} />
              <Text style={styles.ratingText}>{ratingText}</Text>
            </View>
          ) : (
            <View />
          )}

          {year ? (
            <View style={styles.yearBadge}>
              <Text style={styles.yearText}>{year}</Text>
            </View>
          ) : null}
        </View>

        {/* Bottom editorial scrim */}
        <LinearGradient
          pointerEvents="none"
          colors={[
            'transparent',
            'rgba(9, 9, 15, 0.72)',
            'rgba(9, 9, 15, 0.96)',
          ]}
          locations={[0, 0.45, 1]}
          style={styles.gradient}
        />

        <View style={styles.content} pointerEvents="none">
          <Text style={styles.title} numberOfLines={2}>
            {vn.title}
          </Text>

          <View style={styles.metaRow}>
            {devName ? (
              <Text style={styles.devText} numberOfLines={1}>
                {devName}
              </Text>
            ) : vn.alttitle ? (
              <Text style={styles.devText} numberOfLines={1}>
                {vn.alttitle}
              </Text>
            ) : (
              <View style={{ flex: 1 }} />
            )}

            {lengthBadge ? (
              <View style={styles.lengthChip}>
                <Clock color={colors.secondary} size={10} />
                <Text style={styles.lengthText}>{lengthBadge}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </ScaleButton>
    </View>
  );
};

export const VnCard = React.memo(VnCardInner);

const styles = StyleSheet.create({
  containerWrapper: {
    width: '50%',
    padding: spacing.xs + 2,
  },
  card: {
    height: 254,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topBadges: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(9, 9, 15, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 184, 0, 0.35)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: borderRadius.round,
  },
  ratingText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  yearBadge: {
    backgroundColor: 'rgba(9, 9, 15, 0.78)',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: borderRadius.round,
  },
  yearText: {
    color: colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
  },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
  },
  content: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.sm + 4,
  },
  title: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 19,
    marginBottom: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  devText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  lengthChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.secondaryMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  lengthText: {
    color: colors.secondary,
    fontSize: 10,
    fontWeight: '700',
  },
});
