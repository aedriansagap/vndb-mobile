import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Check, Database, Eye, Shield, Trash2, X } from 'lucide-react-native';
import { SpoilerLevel, usePreferences } from '../../context/PreferencesContext';
import { clearOfflineQueryCache } from '../../query/queryClient';
import { hapticSelection, hapticWarning } from '../../utils/haptics';
import { colors, spacing, borderRadius } from '../../theme/colors';

export const PreferencesCard: React.FC = () => {
  const {
    blurNsfw,
    setBlurNsfw,
    defaultSpoilerLevel,
    setDefaultSpoilerLevel,
    recentSearches,
    clearRecentSearches,
  } = usePreferences();

  const [clearingCache, setClearingCache] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  useEffect(() => {
    if (!cacheCleared) return;
    const timer = setTimeout(() => setCacheCleared(false), 2600);
    return () => clearTimeout(timer);
  }, [cacheCleared]);

  const handleClearOfflineCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    try {
      hapticWarning();
      await clearOfflineQueryCache();
      setCacheCleared(true);
    } finally {
      setClearingCache(false);
    }
  };

  return (
    <View style={styles.prefsCard}>
      <View style={styles.prefRow}>
        <View style={styles.prefInfo}>
          <View style={styles.prefTitleRow}>
            <Shield color={colors.success} size={15} />
            <Text style={styles.prefTitle}>Safe Mode (Blur NSFW Art)</Text>
          </View>
          <Text style={styles.prefSub}>
            Automatically blur explicit or graphic covers & screenshots.
          </Text>
        </View>
        <Switch
          value={blurNsfw}
          onValueChange={(val) => {
            hapticSelection();
            setBlurNsfw(val);
          }}
          trackColor={{ false: colors.surfaceLight, true: colors.primary }}
          thumbColor="#FFF"
        />
      </View>

      <View style={[styles.prefRow, styles.prefRowCol]}>
        <View style={styles.prefTitleRow}>
          <Eye color={colors.accent} size={15} />
          <Text style={styles.prefTitle}>Default Spoiler Level</Text>
        </View>
        <Text style={styles.prefSub}>
          Controls default visibility of spoiler tags, character roles & traits.
        </Text>
        <View style={styles.spoilerOptionsRow}>
          {(
            [
              { lvl: 0, label: 'Hide All' },
              { lvl: 1, label: 'Minor' },
              { lvl: 2, label: 'Show All' },
            ] as { lvl: SpoilerLevel; label: string }[]
          ).map((opt) => {
            const active = defaultSpoilerLevel === opt.lvl;
            return (
              <TouchableOpacity
                key={opt.lvl}
                style={[
                  styles.spoilerChoice,
                  active && styles.spoilerChoiceActive,
                ]}
                onPress={() => {
                  if (opt.lvl !== defaultSpoilerLevel) {
                    hapticSelection();
                    setDefaultSpoilerLevel(opt.lvl);
                  }
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Default spoiler level: ${opt.label}`}
              >
                <Text
                  style={[
                    styles.spoilerChoiceText,
                    active && styles.spoilerChoiceTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <TouchableOpacity
        style={styles.actionRowBtn}
        onPress={handleClearOfflineCache}
        disabled={clearingCache}
        accessibilityRole="button"
        accessibilityLabel="Clear offline API cache"
      >
        {clearingCache ? (
          <ActivityIndicator size="small" color={colors.secondary} />
        ) : cacheCleared ? (
          <Check color={colors.success} size={15} />
        ) : (
          <Database color={colors.secondary} size={14} />
        )}
        <Text
          style={[
            styles.actionRowText,
            cacheCleared && styles.actionRowTextSuccess,
          ]}
        >
          {clearingCache
            ? 'Clearing Offline Cache...'
            : cacheCleared
            ? 'Offline Cache Cleared'
            : 'Clear Offline Cache'}
        </Text>
      </TouchableOpacity>

      {recentSearches.length > 0 && (
        <TouchableOpacity
          style={styles.actionRowBtn}
          onPress={() => {
            hapticWarning();
            clearRecentSearches();
          }}
          accessibilityRole="button"
          accessibilityLabel="Clear recent searches"
        >
          <Trash2 color={colors.textMuted} size={14} />
          <Text style={styles.actionRowText}>
            Clear Recent Searches ({recentSearches.length})
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

interface PreferencesModalProps {
  visible: boolean;
  bottomInset: number;
  onClose: () => void;
}

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  visible,
  bottomInset,
  onClose,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
  >
    <View style={styles.modalOverlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        style={[
          styles.modalSheet,
          { paddingBottom: Math.max(bottomInset, spacing.md) + spacing.sm },
        ]}
      >
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Preferences</Text>
          <TouchableOpacity
            style={styles.modalClose}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close preferences"
          >
            <X color={colors.text} size={20} />
          </TouchableOpacity>
        </View>
        <View style={styles.modalBody}>
          <PreferencesCard />
        </View>
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  prefsCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  prefRowCol: {
    flexDirection: 'column',
    alignItems: 'stretch',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: 6,
  },
  prefInfo: {
    flex: 1,
  },
  prefTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  prefTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  prefSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  spoilerOptionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  spoilerChoice: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  spoilerChoiceActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primaryBorder,
  },
  spoilerChoiceText: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '700',
  },
  spoilerChoiceTextActive: {
    color: colors.primary,
  },
  actionRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  actionRowText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  actionRowTextSuccess: {
    color: colors.success,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    padding: spacing.md,
  },
});
