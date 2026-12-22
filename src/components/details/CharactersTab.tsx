import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Eye, Mic, RefreshCw } from 'lucide-react-native';
import { Character } from '../../api/vndb';
import { SpoilerLevel } from '../../context/PreferencesContext';
import { SafeImage } from '../SafeImage';
import { ScaleButton } from '../animations/ScaleButton';
import { hapticSelection } from '../../utils/haptics';
import { formatCharacterRole } from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

export interface VoiceActorInfo {
  id?: string;
  name: string;
  original?: string | null;
  note?: string | null;
}

export interface CharactersTabProps {
  vnId: string;
  characters: Character[];
  vaByCharId: Record<string, VoiceActorInfo[]>;
  defaultSpoilerLevel: SpoilerLevel;
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpenCharacter: (char: Character, voiceActors: VoiceActorInfo[]) => void;
}

const ROLE_FILTERS = [
  { id: 'all', label: 'All Roles' },
  { id: 'main', label: 'Protagonist' },
  { id: 'primary', label: 'Main' },
  { id: 'side', label: 'Side' },
  { id: 'appears', label: 'Cameo' },
] as const;

export const CharactersTab: React.FC<CharactersTabProps> = ({
  vnId,
  characters,
  vaByCharId,
  defaultSpoilerLevel,
  loading,
  error,
  hasMore,
  loadingMore,
  onRetry,
  onLoadMore,
  onOpenCharacter,
}) => {
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [spoilerLevel, setSpoilerLevel] =
    useState<SpoilerLevel>(defaultSpoilerLevel);

  const processedCharacters = useMemo(() => {
    return characters
      .map((char) => {
        const vnLink = char.vns?.find((v) => v.id === vnId);
        const role = vnLink?.role || 'side';
        const spoiler = vnLink?.spoiler ?? 0;
        return { char, role, spoiler, roleMeta: formatCharacterRole(role) };
      })
      .filter((item) => item.spoiler <= spoilerLevel)
      .filter((item) => roleFilter === 'all' || item.role === roleFilter)
      .sort((a, b) => a.roleMeta.order - b.roleMeta.order);
  }, [characters, vnId, spoilerLevel, roleFilter]);

  return (
    <View style={styles.tabContent}>
      <View style={styles.controlsBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {ROLE_FILTERS.map((r) => (
            <TouchableOpacity
              key={r.id}
              style={[
                styles.miniFilterPill,
                roleFilter === r.id && styles.miniFilterPillActive,
              ]}
              onPress={() => {
                if (roleFilter !== r.id) {
                  hapticSelection();
                  setRoleFilter(r.id);
                }
              }}
            >
              <Text
                style={[
                  styles.miniFilterText,
                  roleFilter === r.id && styles.miniFilterTextActive,
                ]}
              >
                {r.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.spoilerBar}>
          <Eye color={colors.textMuted} size={13} />
          <Text style={styles.spoilerBarLabel}>Spoilers:</Text>
          {([0, 1, 2] as SpoilerLevel[]).map((lvl) => (
            <TouchableOpacity
              key={lvl}
              style={[
                styles.spoilerBtn,
                spoilerLevel === lvl && styles.spoilerBtnActive,
              ]}
              onPress={() => {
                if (spoilerLevel !== lvl) {
                  hapticSelection();
                  setSpoilerLevel(lvl);
                }
              }}
            >
              <Text
                style={[
                  styles.spoilerBtnText,
                  spoilerLevel === lvl && styles.spoilerBtnTextActive,
                ]}
              >
                {lvl === 0 ? 'None' : lvl === 1 ? 'Minor' : 'All'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
            <RefreshCw color={colors.text} size={14} />
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : processedCharacters.length === 0 ? (
        <Text style={styles.emptyText}>No characters match these filters.</Text>
      ) : (
        <View style={styles.charGrid}>
          {processedCharacters.map(({ char, roleMeta, spoiler }) => {
            const vas = vaByCharId[char.id] || [];
            return (
              <View key={char.id} style={styles.charCardWrap}>
                <ScaleButton
                  style={styles.charCard}
                  onPress={() => onOpenCharacter(char, vas)}
                >
                  <SafeImage
                    uri={char.image?.url}
                    sexual={char.image?.sexual}
                    violence={char.image?.violence}
                    style={styles.charImg}
                    compactBadge
                  />
                  <View style={styles.charRoleBadge}>
                    <Text style={styles.charRoleBadgeText}>
                      {roleMeta.label}
                    </Text>
                  </View>
                  {spoiler > 0 && (
                    <View style={styles.charSpoilerTag}>
                      <Text style={styles.charSpoilerTagText}>Spoiler</Text>
                    </View>
                  )}
                  <View style={styles.charCardFooter}>
                    <Text style={styles.charName} numberOfLines={1}>
                      {char.name}
                    </Text>
                    {char.original ? (
                      <Text style={styles.charOriginal} numberOfLines={1}>
                        {char.original}
                      </Text>
                    ) : null}
                    {vas.length > 0 ? (
                      <View style={styles.charVaRow}>
                        <Mic color={colors.accent} size={10} />
                        <Text style={styles.charVaText} numberOfLines={1}>
                          {vas[0].name}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </ScaleButton>
              </View>
            );
          })}
        </View>
      )}

      {hasMore && !loading && (
        <TouchableOpacity
          style={styles.loadMoreBtn}
          onPress={onLoadMore}
          disabled={loadingMore}
        >
          {loadingMore ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.loadMoreText}>Load More Characters</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  tabContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  controlsBar: {
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  miniFilterPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.round,
  },
  miniFilterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  miniFilterText: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '700',
  },
  miniFilterTextActive: {
    color: '#FFF',
  },
  spoilerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  spoilerBarLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginRight: 2,
  },
  spoilerBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  spoilerBtnActive: {
    backgroundColor: colors.surfaceLight,
    borderColor: colors.primaryBorder,
  },
  spoilerBtnText: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  spoilerBtnTextActive: {
    color: colors.primary,
  },
  charGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
  charCardWrap: {
    width: '50%',
    padding: spacing.xs,
  },
  charCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    position: 'relative',
  },
  charImg: {
    width: '100%',
    height: 175,
  },
  charRoleBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: 'rgba(9, 9, 15, 0.82)',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.round,
  },
  charRoleBadgeText: {
    color: colors.secondary,
    fontSize: 10,
    fontWeight: '800',
  },
  charSpoilerTag: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
  },
  charSpoilerTagText: {
    color: '#FFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  charCardFooter: {
    padding: spacing.sm + 2,
  },
  charName: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '800',
  },
  charOriginal: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  charVaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
  },
  charVaText: {
    flex: 1,
    color: colors.accent,
    fontSize: 11,
    fontWeight: '600',
  },
  loadMoreBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  loadMoreText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  errorCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  errorText: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.xs,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md + 4,
    paddingVertical: 10,
    borderRadius: borderRadius.round,
  },
  retryText: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
});
