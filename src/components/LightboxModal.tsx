import React from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { VNImage } from '../api/vndb';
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
  const { width, height } = Dimensions.get('window');

  if (!visible || images.length === 0) return null;

  const safeIdx = Math.max(0, Math.min(currentIndex, images.length - 1));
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
          >
            <X color={colors.text} size={22} />
          </TouchableOpacity>
        </View>

        {/* Main image */}
        <View style={styles.imageStage}>
          <Image
            source={{ uri: current.url }}
            style={{ width: width - spacing.md * 2, height: height * 0.68 }}
            resizeMode="contain"
          />
        </View>

        {/* Bottom navigation controls */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.sm },
          ]}
        >
          <TouchableOpacity
            style={[styles.navBtn, !hasPrev && styles.navBtnDisabled]}
            onPress={() => hasPrev && onChangeIndex(safeIdx - 1)}
            disabled={!hasPrev}
            activeOpacity={0.8}
          >
            <ChevronLeft color={hasPrev ? colors.text : colors.textSubtle} size={22} />
            <Text style={[styles.navLabel, !hasPrev && styles.navLabelDisabled]}>
              Previous
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navBtn, !hasNext && styles.navBtnDisabled]}
            onPress={() => hasNext && onChangeIndex(safeIdx + 1)}
            disabled={!hasNext}
            activeOpacity={0.8}
          >
            <Text style={[styles.navLabel, !hasNext && styles.navLabelDisabled]}>
              Next
            </Text>
            <ChevronRight color={hasNext ? colors.text : colors.textSubtle} size={22} />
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
  imageStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
