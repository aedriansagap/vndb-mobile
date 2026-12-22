import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BarChart3 } from 'lucide-react-native';
import { UserListEntry } from '../../api/vndb';
import { colors, spacing, borderRadius } from '../../theme/colors';

export interface ScoreBucket {
  score: number;
  count: number;
}

const MAX_BAR_HEIGHT = 44;
const MIN_BAR_HEIGHT = 4;

export function buildScoreBuckets(entries: UserListEntry[]): {
  buckets: ScoreBucket[];
  totalRated: number;
  maxCount: number;
} {
  const counts = new Array<number>(10).fill(0);
  let totalRated = 0;

  for (const entry of entries) {
    if (typeof entry.vote === 'number' && Number.isFinite(entry.vote)) {
      const bucket = Math.min(10, Math.max(1, Math.round(entry.vote / 10)));
      counts[bucket - 1] += 1;
      totalRated += 1;
    }
  }

  let maxCount = 0;
  const buckets: ScoreBucket[] = counts.map((count, idx) => {
    if (count > maxCount) maxCount = count;
    return { score: idx + 1, count };
  });

  return { buckets, totalRated, maxCount };
}

interface ScoreDistributionBarProps {
  entries: UserListEntry[];
}

export const ScoreDistributionBar: React.FC<ScoreDistributionBarProps> = ({
  entries,
}) => {
  const { buckets, totalRated, maxCount } = useMemo(
    () => buildScoreBuckets(entries),
    [entries]
  );

  if (totalRated === 0) return null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <BarChart3 color={colors.secondary} size={14} />
          <Text style={styles.title}>Score Distribution</Text>
        </View>
        <Text style={styles.meta}>
          {totalRated} rated {totalRated === 1 ? 'title' : 'titles'}
        </Text>
      </View>

      <View style={styles.barsRow}>
        {buckets.map((bucket) => {
          const isPeak = bucket.count > 0 && bucket.count === maxCount;
          const height =
            bucket.count > 0 && maxCount > 0
              ? Math.max(
                  8,
                  Math.round((bucket.count / maxCount) * MAX_BAR_HEIGHT)
                )
              : MIN_BAR_HEIGHT;

          return (
            <View key={bucket.score} style={styles.barCol}>
              <Text style={styles.barCount}>
                {bucket.count > 0 ? bucket.count : ''}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { height },
                    bucket.count === 0
                      ? styles.barFillEmpty
                      : isPeak
                      ? styles.barFillPeak
                      : styles.barFillActive,
                  ]}
                />
              </View>
              <Text
                style={[styles.scoreLabel, isPeak && styles.scoreLabelPeak]}
              >
                {bucket.score}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm + 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '800',
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
  },
  barCount: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    height: 14,
    marginBottom: 3,
  },
  barTrack: {
    height: MAX_BAR_HEIGHT,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '72%',
    maxWidth: 18,
    borderRadius: borderRadius.xs,
  },
  barFillEmpty: {
    backgroundColor: colors.surfaceLight,
  },
  barFillActive: {
    backgroundColor: colors.secondary,
  },
  barFillPeak: {
    backgroundColor: colors.primary,
  },
  scoreLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 5,
  },
  scoreLabelPeak: {
    color: colors.primary,
  },
});
