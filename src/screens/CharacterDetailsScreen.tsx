import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Cake,
  ChevronRight,
  Droplet,
  ExternalLink,
  Eye,
  Mic,
  RefreshCw,
  Ruler,
  Scale,
  Share2,
  Sparkles,
  Star,
  User as UserIcon,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { fetchCharacterDetails } from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { RootStackParamList } from '../navigation/types';
import { SafeImage } from '../components/SafeImage';
import { VndbText } from '../components/VndbText';
import { ScaleButton } from '../components/animations/ScaleButton';
import { FadeInView } from '../components/animations/FadeInView';
import { SpoilerLevel, usePreferences } from '../context/PreferencesContext';
import {
  formatBirthday,
  formatBloodType,
  formatCharacterRole,
  formatGender,
  formatMeasurements,
  formatRating,
  formatReleaseYear,
  formatSex,
} from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

type CharacterDetailsProps = NativeStackScreenProps<
  RootStackParamList,
  'CharacterDetails'
>;

export const CharacterDetailsScreen: React.FC<CharacterDetailsProps> = ({
  route,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { defaultSpoilerLevel, blurNsfw } = usePreferences();

  const initialChar = route.params.character;
  const charId = route.params.characterId || initialChar?.id || '';
  const voiceActors = route.params.voiceActors || [];

  const [spoilerLevel, setSpoilerLevel] =
    useState<SpoilerLevel>(defaultSpoilerLevel);

  const charQuery = useQuery({
    queryKey: queryKeys.characterDetail(charId),
    enabled: Boolean(charId),
    queryFn: ({ signal }) => fetchCharacterDetails(charId, signal),
  });

  const character = charQuery.data ?? initialChar ?? null;
  const loading = charQuery.isPending;
  const error =
    charQuery.isError
      ? charQuery.error instanceof Error
        ? charQuery.error.message
        : 'Failed to load character details'
      : null;

  const handleRetry = useCallback(() => {
    charQuery.refetch();
  }, [charQuery]);

  const handleVndbLink = useCallback(
    (target: { type: 'vn' | 'character' | 'staff'; id: string }) => {
      if (target.type === 'vn') {
        navigation.push('Details', { vnId: target.id });
      } else if (target.type === 'staff') {
        navigation.push('StaffDetails', { staffId: target.id });
      } else if (target.id !== charId) {
        navigation.push('CharacterDetails', { characterId: target.id });
      }
    },
    [navigation, charId]
  );

  const handleShare = () => {
    if (!charId) return;
    const url = `https://vndb.org/${charId}`;
    Share.share({
      title: character?.name || charId,
      message: `${character?.name || 'Character'} on VNDB: ${url}`,
      url,
    }).catch(() => {});
  };

  const handleOpenVndb = () => {
    if (!charId) return;
    Linking.openURL(`https://vndb.org/${charId}`).catch(() => {});
  };

  // Structured physical & biographical stats
  const statItems = useMemo(() => {
    if (!character) return [];
    const items: {
      label: string;
      value: string;
      Icon: React.ComponentType<{ color?: string; size?: number }>;
      color: string;
    }[] = [];

    const genderStr =
      formatGender(character.gender, spoilerLevel > 0) ||
      formatSex(character.sex, spoilerLevel > 0);
    if (genderStr) {
      items.push({
        label: 'Gender',
        value: genderStr,
        Icon: UserIcon,
        color: colors.secondary,
      });
    }
    if (character.age !== null && character.age !== undefined) {
      items.push({
        label: 'Age',
        value: `${character.age} yrs`,
        Icon: Sparkles,
        color: colors.primary,
      });
    }
    const bday = formatBirthday(character.birthday);
    if (bday) {
      items.push({
        label: 'Birthday',
        value: bday,
        Icon: Cake,
        color: colors.gold,
      });
    }
    const blood = formatBloodType(character.blood_type);
    if (blood) {
      items.push({
        label: 'Blood Type',
        value: blood,
        Icon: Droplet,
        color: colors.error,
      });
    }
    if (character.height) {
      items.push({
        label: 'Height',
        value: `${character.height} cm`,
        Icon: Ruler,
        color: colors.accent,
      });
    }
    if (character.weight) {
      items.push({
        label: 'Weight',
        value: `${character.weight} kg`,
        Icon: Scale,
        color: colors.info,
      });
    }
    const meas = formatMeasurements(
      character.bust,
      character.waist,
      character.hips,
      character.cup
    );
    if (meas) {
      items.push({
        label: 'Measurements',
        value: meas,
        Icon: Ruler,
        color: colors.primary,
      });
    }

    return items;
  }, [character, spoilerLevel]);

  // Grouped Traits
  const groupedTraits = useMemo(() => {
    const map: Record<string, { id: string; name: string; spoiler: number }[]> =
      {};
    (character?.traits || [])
      .filter((t) => !t.lie)
      .filter((t) => t.spoiler <= spoilerLevel)
      .filter((t) => !(blurNsfw && t.sexual))
      .forEach((t) => {
        const group = t.group_name || 'General';
        if (!map[group]) map[group] = [];
        if (!map[group].some((x) => x.id === t.id)) {
          map[group].push({ id: t.id, name: t.name, spoiler: t.spoiler });
        }
      });
    return Object.entries(map);
  }, [character?.traits, spoilerLevel, blurNsfw]);

  // Deduplicated Visual Novel Appearances
  const vnAppearances = useMemo(() => {
    const seen = new Set<string>();
    return (character?.vns || [])
      .filter((v) => v.spoiler <= spoilerLevel)
      .filter((v) => {
        if (seen.has(v.id)) return false;
        seen.add(v.id);
        return true;
      });
  }, [character?.vns, spoilerLevel]);

  return (
    <View style={styles.container}>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: spacing.xxl + insets.bottom }}
      >
        {/* Portrait Hero */}
        <View style={styles.headerContainer}>
          <SafeImage
            uri={character?.image?.url}
            sexual={character?.image?.sexual}
            violence={character?.image?.violence}
            style={styles.coverImage}
            resizeMode="cover"
            allowReveal
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              'rgba(9, 9, 15, 0.25)',
              'rgba(9, 9, 15, 0.65)',
              colors.background,
            ]}
            locations={[0, 0.6, 1]}
            style={styles.gradient}
          />

          {/* Floating Safe-Area Controls */}
          <View
            style={[
              styles.topBar,
              { paddingTop: Math.max(insets.top, spacing.md) + spacing.xs },
            ]}
          >
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft color={colors.text} size={22} />
            </TouchableOpacity>
            <View style={styles.topBarRight}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={handleShare}
                accessibilityRole="button"
                accessibilityLabel="Share character"
              >
                <Share2 color={colors.text} size={19} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={handleOpenVndb}
                accessibilityRole="button"
                accessibilityLabel="Open character on VNDB"
              >
                <ExternalLink color={colors.text} size={19} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Character Info Body */}
        <View style={styles.contentContainer}>
          {error && !character ? (
            <View style={styles.errorBox}>
              <AlertCircle color={colors.error} size={30} />
              <Text style={styles.errorTitle}>Unable to load character</Text>
              <Text style={styles.errorText} selectable>
                {error}
              </Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={handleRetry}
                accessibilityRole="button"
                accessibilityLabel="Retry loading character"
              >
                <RefreshCw color={colors.text} size={15} />
                <Text style={styles.retryText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
          <FadeInView delay={0} duration={260} slideUpOffset={10}>
            <Text style={styles.title} selectable>
              {character?.name || 'Loading...'}
            </Text>
            {character?.original ? (
              <Text style={styles.altTitle} selectable>
                {character.original}
              </Text>
            ) : null}

            {character?.aliases && character.aliases.length > 0 ? (
              <Text style={styles.aliases} selectable>
                Also known as: {character.aliases.join(' · ')}
              </Text>
            ) : null}

            {/* Voice Actor Banner */}
            {voiceActors.length > 0 && (
              <View style={styles.vaBanner}>
                <View style={styles.vaIconCircle}>
                  <Mic color={colors.accent} size={16} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vaLabel}>Voiced By</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    {voiceActors.map((v, idx) =>
                      v.id ? (
                        <TouchableOpacity
                          key={`${v.id}-${idx}`}
                          onPress={() =>
                            navigation.push('StaffDetails', {
                              staffId: v.id!,
                              staffName: v.name,
                              staffOriginal: v.original,
                            })
                          }
                          activeOpacity={0.75}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
                          accessibilityRole="button"
                          accessibilityLabel={`Open voice actor ${v.name}`}
                        >
                          <Text style={[styles.vaNames, { color: colors.accent }]}>
                            {v.original ? `${v.name} (${v.original})` : v.name}
                          </Text>
                          <ChevronRight color={colors.accent} size={13} />
                        </TouchableOpacity>
                      ) : (
                        <Text key={`${v.name}-${idx}`} style={styles.vaNames}>
                          {v.original ? `${v.name} (${v.original})` : v.name}
                        </Text>
                      )
                    )}
                  </View>
                </View>
              </View>
            )}

            {/* Profile Stats Grid */}
            {statItems.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Profile</Text>
                <View style={styles.statsGrid}>
                  {statItems.map(({ label, value, Icon, color }) => (
                    <View key={label} style={styles.statTile}>
                      <View style={styles.statTileHeader}>
                        <Icon color={color} size={13} />
                        <Text style={styles.statTileLabel}>{label}</Text>
                      </View>
                      <Text style={styles.statTileValue}>{value}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Biography */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Biography</Text>
              <View style={styles.card}>
                <VndbText
                  text={character?.description}
                  onNavigateVndbLink={handleVndbLink}
                />
              </View>
            </View>

            {/* Spoiler Level Control */}
            <View style={styles.spoilerBar}>
              <Eye color={colors.textMuted} size={14} />
              <Text style={styles.spoilerBarLabel}>Trait & Role Spoilers:</Text>
              {([0, 1, 2] as SpoilerLevel[]).map((lvl) => (
                <TouchableOpacity
                  key={lvl}
                  style={[
                    styles.spoilerBtn,
                    spoilerLevel === lvl && styles.spoilerBtnActive,
                  ]}
                  onPress={() => setSpoilerLevel(lvl)}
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

            {/* Character Traits */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Traits</Text>
              {loading && groupedTraits.length === 0 ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : groupedTraits.length === 0 ? (
                <Text style={styles.emptyText}>No traits listed.</Text>
              ) : (
                <View style={styles.card}>
                  {groupedTraits.map(([group, traits], idx) => (
                    <View
                      key={group}
                      style={[
                        styles.traitGroup,
                        idx === groupedTraits.length - 1 && {
                          borderBottomWidth: 0,
                          paddingBottom: 0,
                        },
                      ]}
                    >
                      <Text style={styles.traitGroupLabel}>{group}</Text>
                      <View style={styles.traitChipWrap}>
                        {traits.map((t) => (
                          <View
                            key={t.id}
                            style={[
                              styles.traitChip,
                              t.spoiler > 0 && styles.traitChipSpoiler,
                            ]}
                          >
                            <Text style={styles.traitChipText}>{t.name}</Text>
                            {t.spoiler > 0 && (
                              <Text style={styles.traitSpoilerDot}>!</Text>
                            )}
                          </View>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Visual Novel Appearances */}
            {vnAppearances.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  Appears In ({vnAppearances.length})
                </Text>
                {vnAppearances.map((vn) => {
                  const roleInfo = formatCharacterRole(vn.role);
                  return (
                    <ScaleButton
                      key={vn.id}
                      style={styles.vnCard}
                      onPress={() =>
                        navigation.push('Details', {
                          vnId: vn.id,
                          vn: {
                            id: vn.id,
                            title: vn.title,
                            alttitle: vn.alttitle || null,
                            released: vn.released,
                            rating: vn.rating ?? null,
                            image: vn.image || null,
                            description: null,
                          },
                        })
                      }
                    >
                      <SafeImage
                        uri={vn.image?.thumbnail || vn.image?.url}
                        sexual={vn.image?.sexual}
                        violence={vn.image?.violence}
                        style={styles.vnThumb}
                        compactBadge
                      />
                      <View style={styles.vnBody}>
                        <View style={styles.vnRolePill}>
                          <Text style={styles.vnRoleText}>
                            {roleInfo.label}
                          </Text>
                        </View>
                        <Text style={styles.vnTitle} numberOfLines={2}>
                          {vn.title}
                        </Text>
                        <View style={styles.vnMeta}>
                          {vn.rating ? (
                            <View style={styles.vnRating}>
                              <Star
                                color={colors.gold}
                                fill={colors.gold}
                                size={11}
                              />
                              <Text style={styles.vnRatingText}>
                                {formatRating(vn.rating)}
                              </Text>
                            </View>
                          ) : null}
                          {formatReleaseYear(vn.released) ? (
                            <Text style={styles.vnYear}>
                              {formatReleaseYear(vn.released)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      <ChevronRight
                        color={colors.textMuted}
                        size={18}
                        style={{ marginRight: spacing.sm }}
                      />
                    </ScaleButton>
                  );
                })}
              </View>
            )}
          </FadeInView>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerContainer: {
    width: '100%',
    height: 440,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  gradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBarRight: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(9, 9, 15, 0.72)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    paddingHorizontal: spacing.md,
    marginTop: -95,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.4,
  },
  altTitle: {
    fontSize: 16,
    color: colors.textMuted,
    marginTop: 3,
  },
  aliases: {
    fontSize: 12.5,
    color: colors.textSubtle,
    marginTop: 6,
    fontStyle: 'italic',
  },
  vaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  vaIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accentMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vaLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  vaNames: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '700',
    marginTop: 2,
  },
  section: {
    marginTop: spacing.lg,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
  statTile: {
    width: '47%',
    margin: '1.5%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.sm + 4,
  },
  statTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  statTileLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  statTileValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  spoilerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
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
  traitGroup: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  traitGroupLabel: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.xs + 2,
  },
  traitChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  traitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.round,
  },
  traitChipSpoiler: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryMuted,
  },
  traitChipText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  traitSpoilerDot: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '900',
  },
  vnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  vnThumb: {
    width: 72,
    height: 98,
  },
  vnBody: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  vnRolePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accentMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
    marginBottom: 4,
  },
  vnRoleText: {
    color: colors.accent,
    fontSize: 10.5,
    fontWeight: '800',
  },
  vnTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  vnMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 5,
  },
  vnRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  vnRatingText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  vnYear: {
    color: colors.textMuted,
    fontSize: 12,
  },
  emptyText: {
    color: colors.textMuted,
    fontStyle: 'italic',
    fontSize: 13.5,
  },
  errorBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  errorTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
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
