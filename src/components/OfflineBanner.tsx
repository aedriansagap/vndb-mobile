import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
import { WifiOff } from 'lucide-react-native';
import { colors, spacing } from '../theme/colors';

export const OfflineBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const networkState = useNetworkState();

  const isOffline =
    networkState.isConnected === false ||
    networkState.isInternetReachable === false;

  if (!isOffline) return null;

  return (
    <View
      style={[
        styles.banner,
        { paddingTop: Math.max(insets.top, spacing.xs) + 4 },
      ]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <WifiOff color={colors.warning} size={14} />
      <Text style={styles.text}>Offline — showing cached data</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#1E1810',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245, 158, 11, 0.35)',
    paddingBottom: 7,
    paddingHorizontal: spacing.md,
  },
  text: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
