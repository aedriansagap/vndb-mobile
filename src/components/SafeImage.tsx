import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
  ImageResizeMode,
} from 'react-native';
import { Image, ImageContentFit, ImageStyle } from 'expo-image';
import { Eye, EyeOff, ImageOff } from 'lucide-react-native';
import { usePreferences } from '../context/PreferencesContext';
import { colors, borderRadius, spacing } from '../theme/colors';

interface SafeImageProps {
  uri?: string | null;
  sexual?: number;
  violence?: number;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
  allowReveal?: boolean;
  compactBadge?: boolean;
  placeholderLabel?: string;
}

export const isSensitiveImage = (sexual = 0, violence = 0): boolean =>
  sexual >= 1 || violence >= 1.5;

function mapResizeMode(mode: ImageResizeMode): ImageContentFit {
  switch (mode) {
    case 'contain':
      return 'contain';
    case 'stretch':
      return 'fill';
    case 'center':
      return 'none';
    case 'cover':
    default:
      return 'cover';
  }
}

const SafeImageInner: React.FC<SafeImageProps> = ({
  uri,
  sexual = 0,
  violence = 0,
  style,
  imageStyle,
  resizeMode = 'cover',
  allowReveal = false,
  compactBadge = false,
  placeholderLabel,
}) => {
  const { blurNsfw } = usePreferences();
  const [revealed, setRevealed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  // Reset per-image reveal and error state when recycled with a different URI
  useEffect(() => {
    setRevealed(false);
    setLoadFailed(false);
  }, [uri]);

  const flagged = isSensitiveImage(sexual, violence);
  const shouldBlur = blurNsfw && flagged && !revealed;

  if (!uri || loadFailed) {
    return (
      <View style={[styles.placeholder, style]}>
        <ImageOff color={colors.textSubtle} size={compactBadge ? 18 : 24} />
        {placeholderLabel && !compactBadge ? (
          <Text style={styles.placeholderText}>{placeholderLabel}</Text>
        ) : null}
      </View>
    );
  }

  const label = sexual >= 1 ? '18+' : 'Graphic';

  return (
    <View style={[styles.wrapper, style]}>
      <Image
        source={{ uri }}
        style={[styles.image, imageStyle]}
        contentFit={mapResizeMode(resizeMode)}
        cachePolicy="memory-disk"
        recyclingKey={uri}
        transition={180}
        blurRadius={shouldBlur ? 22 : 0}
        onError={() => setLoadFailed(true)}
      />

      {shouldBlur && (
        <View style={styles.scrim} pointerEvents={allowReveal ? 'auto' : 'none'}>
          {allowReveal ? (
            <TouchableOpacity
              style={[styles.badge, compactBadge && styles.badgeCompact]}
              onPress={() => setRevealed(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Reveal ${label} image`}
            >
              <Eye color={colors.text} size={compactBadge ? 12 : 14} />
              <Text
                style={[
                  styles.badgeText,
                  compactBadge && styles.badgeTextCompact,
                ]}
              >
                {compactBadge ? label : `${label} · Tap to view`}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.badge, compactBadge && styles.badgeCompact]}>
              <EyeOff color={colors.text} size={compactBadge ? 11 : 13} />
              <Text
                style={[
                  styles.badgeText,
                  compactBadge && styles.badgeTextCompact,
                ]}
              >
                {label}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

export const SafeImage = React.memo(SafeImageInner);

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    backgroundColor: colors.surfaceElevated,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs,
  },
  placeholderText: {
    color: colors.textSubtle,
    fontSize: 11,
    fontWeight: '600',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 9, 15, 0.32)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(9, 9, 15, 0.78)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: borderRadius.round,
  },
  badgeCompact: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    gap: 4,
  },
  badgeText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  badgeTextCompact: {
    fontSize: 10,
  },
});
