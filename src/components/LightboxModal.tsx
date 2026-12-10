import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Eye, X } from 'lucide-react-native';
import { VNImage } from '../api/vndb';
import { isSensitiveImage } from './SafeImage';
import { usePreferences } from '../context/PreferencesContext';
import { hapticSelection } from '../utils/haptics';
import { colors, spacing, borderRadius } from '../theme/colors';

interface LightboxModalProps {
  visible: boolean;
  images: VNImage[];
  currentIndex: number;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  visible,
  images,
  currentIndex,
  onChangeIndex,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { blurNsfw } = usePreferences();
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const listRef = useRef<FlatList<VNImage>>(null);

  const safeIdx = Math.max(0, Math.min(currentIndex, Math.max(images.length - 1, 0)));

  useEffect(() => {
    if (!visible) {
      setRevealedIds({});
    }
  }, [visible]);

  // Keep horizontal pager synced when opening or stepping via Prev/Next buttons
  useEffect(() => {
    if (!visible || images.length === 0) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToIndex({
        index: safeIdx,
        animated: false,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, width, images.length]);

  const navigateToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(nextIndex, images.length - 1));
      if (clamped === safeIdx) return;
      hapticSelection();
      onChangeIndex(clamped);
      listRef.current?.scrollToIndex({ index: clamped, animated: true });
    },
    [images.length, safeIdx, onChangeIndex]
  );

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const idx = Math.round(e.nativeEvent.contentOffset.x / width);
      const clamped = Math.max(0, Math.min(idx, images.length - 1));
      if (clamped !== safeIdx) {
        hapticSelection();
        onChangeIndex(clamped);
      }
    },
    [width, images.length, safeIdx, onChangeIndex]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<VNImage> | null | undefined, index: number) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width]
  );

  if (!visible || images.length === 0) return null;

  const current = images[safeIdx];
  const hasPrev = safeIdx > 0;
  const hasNext = safeIdx < images.length - 1;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        {/* Top bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, spacing.md) + spacing.xs },
          ]}
        >
          <View style={styles.counterPill}>
            <Text style={styles.counterText}>
              {safeIdx + 1} / {images.length}
            </Text>
            {current.dims && current.dims.length === 2 ? (
              <Text style={styles.dimsText}>
                {' '}· {current.dims[0]}×{current.dims[1]}
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Close screenshot viewer"
          >
            <X color={colors.text} size={22} />
          </TouchableOpacity>
        </View>

        {/* Swipeable Screenshot Pager with Safe Mode guard */}
        <FlatList
          ref={listRef}
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, idx) => item.id || item.url || String(idx)}
          getItemLayout={getItemLayout}
          initialScrollIndex={safeIdx}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          onScrollToIndexFailed={() => {}}
          windowSize={3}
          maxToRenderPerBatch={3}
          style={styles.pager}
          renderItem={({ item, index }) => {
            const imageKey = item.id || item.url || String(index);
            const flagged = isSensitiveImage(item.sexual, item.violence);
            const shouldBlur = blurNsfw && flagged && !revealedIds[imageKey];
            const badgeLabel = (item.sexual ?? 0) >= 1 ? '18+' : 'Graphic';

            return (
              <View style={[styles.imageStage, { width }]}>
                <Image
                  source={{ uri: item.url }}
                  style={{ width: width - spacing.md * 2, height: height * 0.68 }}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  recyclingKey={item.url}
                  transition={150}
                  blurRadius={shouldBlur ? 26 : 0}
                />
                {shouldBlur && (
                  <View style={styles.safeOverlay}>
                    <TouchableOpacity
                      style={styles.revealBtn}
                      onPress={() => {
                        hapticSelection();
                        setRevealedIds((prev) => ({ ...prev, [imageKey]: true }));
                      }}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel={`Reveal ${badgeLabel} screenshot`}
                    >
                      <Eye color={colors.text} size={16} />
                      <Text style={styles.revealText}>
                        {badgeLabel} · Tap to view
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />

        {/* Bottom navigation controls */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.sm },
          ]}
        >
          <TouchableOpacity
            style={[styles.navBtn, !hasPrev && styles.navBtnDisabled]}
            onPress={() => hasPrev && navigateToIndex(safeIdx - 1)}
            disabled={!hasPrev}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Previous screenshot"
          >
            <ChevronLeft
              color={hasPrev ? colors.text : colors.textSubtle}
              size={22}
            />
            <Text style={[styles.navLabel, !hasPrev && styles.navLabelDisabled]}>
              Previous
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navBtn, !hasNext && styles.navBtnDisabled]}
            onPress={() => hasNext && navigateToIndex(safeIdx + 1)}
            disabled={!hasNext}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Next screenshot"
          >
            <Text style={[styles.navLabel, !hasNext && styles.navLabelDisabled]}>
              Next
            </Text>
            <ChevronRight
              color={hasNext ? colors.text : colors.textSubtle}
              size={22}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 10, 0.96)',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
    borderWidth: 1,
    borderColor: colors.border,
  },
  counterText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dimsText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pager: {
    flex: 1,
  },
  imageStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  safeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 9, 15, 0.35)',
  },
  revealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.overlayStrong,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md + 4,
    paddingVertical: 11,
    borderRadius: borderRadius.round,
  },
  revealText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.round,
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  navLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  navLabelDisabled: {
    color: colors.textSubtle,
  },
});
