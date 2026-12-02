import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, borderRadius, spacing } from '../theme/colors';

interface SkeletonBoxProps {
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({ style }) => {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[styles.box, { opacity: pulse }, style]}
    />
  );
};

export const VnGridSkeleton: React.FC<{ showHero?: boolean }> = ({
  showHero = false,
}) => (
  <View style={styles.container}>
    {showHero && <SkeletonBox style={styles.heroSkeleton} />}
    <View style={styles.grid}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={styles.cardCol}>
          <SkeletonBox style={styles.cardSkeleton} />
        </View>
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: borderRadius.md,
  },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  heroSkeleton: {
    width: '100%',
    height: 210,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
  cardCol: {
    width: '50%',
    padding: spacing.xs,
  },
  cardSkeleton: {
    width: '100%',
    height: 248,
    borderRadius: borderRadius.lg,
  },
});
