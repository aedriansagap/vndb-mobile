import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, borderRadius, spacing } from '../theme/colors';

function usePulseOpacity(shared?: Animated.Value): Animated.Value {
  const local = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (shared) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(local, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(local, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [local, shared]);

  return shared ?? local;
}

interface SkeletonBoxProps {
  style?: StyleProp<ViewStyle>;
  pulseValue?: Animated.Value;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  style,
  pulseValue,
}) => {
  const opacity = usePulseOpacity(pulseValue);

  return <Animated.View style={[styles.box, { opacity }, style]} />;
};

export const VnGridSkeleton: React.FC<{ showHero?: boolean }> = ({
  showHero = false,
}) => {
  // Single shared Animated.loop driver for the entire grid instead of 7 separate loops
  const sharedPulse = usePulseOpacity();

  return (
    <View style={styles.container}>
      {showHero && (
        <SkeletonBox style={styles.heroSkeleton} pulseValue={sharedPulse} />
      )}
      <View style={styles.grid}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={styles.cardCol}>
            <SkeletonBox style={styles.cardSkeleton} pulseValue={sharedPulse} />
          </View>
        ))}
      </View>
    </View>
  );
};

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
