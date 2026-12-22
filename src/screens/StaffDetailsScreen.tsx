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
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  ChevronRight,
  ExternalLink,
  Globe,
  Mic,
  RefreshCw,
  Share2,
  Star,
  User as UserIcon,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Character,
  StaffVNCredit,
  fetchStaffDetails,
  fetchStaffVNs,
  fetchStaffVoicedCharacters,
} from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { RootStackParamList } from '../navigation/types';
import { SafeImage } from '../components/SafeImage';
import { VndbLinkTarget, VndbText } from '../components/VndbText';
import { ScaleButton } from '../components/animations/ScaleButton';
import { hapticSelection } from '../utils/haptics';
import {
  formatLanguage,
  formatRatingShort,
  formatReleaseYear,
  formatStaffRole,
} from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

type StaffDetailsProps = NativeStackScreenProps<
  RootStackParamList,
  'StaffDetails'
>;

type StaffTabKey = 'works' | 'voiced';

export const StaffDetailsScreen: React.FC<StaffDetailsProps> = ({
  route,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { staffId, staffName, staffOriginal } = route.params;
  const [activeTab, setActiveTab] = useState<StaffTabKey>('works');

  const staffQuery = useQuery({
    queryKey: queryKeys.staffDetail(staffId),
    enabled: Boolean(staffId),
    queryFn: ({ signal }) => fetchStaffDetails(staffId, signal),
  });

  const worksQuery = useInfiniteQuery({
    queryKey: queryKeys.staffVNs(staffId),
    enabled: Boolean(staffId),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchStaffVNs(staffId, pageParam, 24, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  const voicedQuery = useInfiniteQuery({
    queryKey: queryKeys.staffCharacters(staffId),
    enabled: Boolean(staffId) && activeTab === 'voiced',
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchStaffVoicedCharacters(staffId, pageParam, 24, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  const staff = staffQuery.data ?? null;
  const displayName = staff?.name || staffName || staffId;
  const displayOriginal = staff?.original ?? staffOriginal ?? null;

  const works = useMemo(() => {
    const seen = new Set<string>();
    const list: StaffVNCredit[] = [];
    for (const page of worksQuery.data?.pages ?? []) {
      for (const vn of page.results) {
        if (!seen.has(vn.id)) {
          seen.add(vn.id);
          list.push(vn);
        }
      }
    }
    return list;
  }, [worksQuery.data]);

  const voicedChars = useMemo(() => {
    const seen = new Set<string>();
    const list: Character[] = [];
    for (const page of voicedQuery.data?.pages ?? []) {
      for (const ch of page.results) {
        if (!seen.has(ch.id)) {
          seen.add(ch.id);
          list.push(ch);
        }
      }
    }
    return list;
  }, [voicedQuery.data]);

  const alternateAliases = useMemo(() => {
    if (!staff?.aliases) return [];
    return staff.aliases.filter(
      (a) => !a.ismain && (a.latin || a.name) && a.latin !== staff.name
    );
  }, [staff]);

  const handleVndbLink = useCallback(
    (target: VndbLinkTarget) => {
      if (target.type === 'vn') {
        navigation.push('Details', { vnId: target.id });
      } else if (target.type === 'character') {
        navigation.push('CharacterDetails', { characterId: target.id });
      } else if (target.id !== staffId) {
        navigation.push('StaffDetails', { staffId: target.id });
      }
    },
    [navigation, staffId]
  );

  const handleShare = () => {
    if (!staffId) return;
    const url = `https://vndb.org/${staffId}`;
    Share.share({
      title: displayName,
      message: `${displayName} on VNDB: ${url}`,
      url,
    }).catch(() => {});
  };

  const handleOpenVndb = () => {
    if (!staffId) return;
    Linking.openURL(`https://vndb.org/${staffId}`).catch(() => {});
  };

  const genderLabel =
    staff?.gender === 'm'
      ? 'Male'
      : staff?.gender === 'f'
      ? 'Female'
      : null;

  return (
    <View style={styles.container}>
      {/* Sticky Header */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, spacing.sm) + 4 },
        ]}
      >
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft color={colors.text} size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {displayName}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={handleShare}
            accessibilityRole="button"
            accessibilityLabel="Share staff profile"
          >
            <Share2 color={colors.text} size={18} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={handleOpenVndb}
            accessibilityRole="button"
            accessibilityLabel="Open staff profile on VNDB"
          >
            <ExternalLink color={colors.text} size={18} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.avatarBadge}>
            <UserIcon color={colors.accent} size={28} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{displayName}</Text>
            {displayOriginal ? (
              <Text style={styles.originalName}>{displayOriginal}</Text>
            ) : null}
            <View style={styles.metaPills}>
              <View style={styles.idPill}>
                <Text style={styles.idPillText}>{staffId}</Text>
              </View>
              {staff?.lang ? (
                <View style={styles.metaPill}>
                  <Globe color={colors.secondary} size={11} />
                  <Text style={styles.metaPillText}>
                    {formatLanguage(staff.lang)}
                  </Text>
                </View>
              ) : null}
              {genderLabel ? (
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>{genderLabel}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {staffQuery.isError && !staff ? (
          <View style={styles.errorBox}>
            <AlertCircle color={colors.error} size={24} />
            <Text style={styles.errorText}>
              {staffQuery.error instanceof Error
                ? staffQuery.error.message
                : 'Failed to load staff profile'}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => staffQuery.refetch()}
            >
              <RefreshCw color="#FFF" size={14} />
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Biography */}
        {staff?.description ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Biography</Text>
            <View style={styles.card}>
              <VndbText
                text={staff.description}
                onNavigateVndbLink={handleVndbLink}
              />
            </View>
          </View>
        ) : null}

        {/* Aliases */}
        {alternateAliases.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Known Aliases ({alternateAliases.length})
            </Text>
            <View style={styles.chipWrap}>
              {alternateAliases.map((alias) => (
                <View key={alias.aid} style={styles.aliasChip}>
                  <Text style={styles.aliasText}>
                    {alias.latin || alias.name}
                  </Text>
                  {alias.latin && alias.name && alias.latin !== alias.name ? (
                    <Text style={styles.aliasSub}>{alias.name}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* External Links */}
        {staff?.extlinks && staff.extlinks.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Links</Text>
            <View style={styles.chipWrap}>
              {staff.extlinks.map((link, idx) => (
                <TouchableOpacity
                  key={`${link.url}-${idx}`}
                  style={styles.linkChip}
                  onPress={() => Linking.openURL(link.url).catch(() => {})}
                >
                  <ExternalLink color={colors.secondary} size={12} />
                  <Text style={styles.linkChipText}>
                    {link.label || link.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}

        {/* Credits / Voice Cast Tabs */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'works' && styles.tabBtnActive]}
            onPress={() => {
              hapticSelection();
              setActiveTab('works');
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === 'works' }}
          >
            <Briefcase
              color={activeTab === 'works' ? '#FFF' : colors.textMuted}
              size={14}
            />
            <Text
              style={[
                styles.tabBtnText,
                activeTab === 'works' && styles.tabBtnTextActive,
              ]}
            >
              Credited VNs{works.length > 0 ? ` (${works.length})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === 'voiced' && styles.tabBtnActive,
            ]}
            onPress={() => {
              hapticSelection();
              setActiveTab('voiced');
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === 'voiced' }}
          >
            <Mic
              color={activeTab === 'voiced' ? '#FFF' : colors.textMuted}
              size={14}
            />
            <Text
              style={[
                styles.tabBtnText,
                activeTab === 'voiced' && styles.tabBtnTextActive,
              ]}
            >
              Voiced Roles
              {voicedChars.length > 0 ? ` (${voicedChars.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'works' ? (
          <View style={styles.listSection}>
            {worksQuery.isPending && works.length === 0 ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginTop: spacing.lg }}
              />
            ) : worksQuery.isError && works.length === 0 ? (
              <View style={styles.errorBox}>
                <AlertCircle color={colors.error} size={22} />
                <Text style={styles.errorText}>
                  {worksQuery.error instanceof Error
                    ? worksQuery.error.message
                    : 'Failed to load credited visual novels'}
                </Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => worksQuery.refetch()}
                >
                  <RefreshCw color="#FFF" size={14} />
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : works.length === 0 ? (
              <Text style={styles.emptyText}>
                No staff visual novel credits found.
              </Text>
            ) : (
              <>
                {works.map((vn) => {
                  const matchedRoles = (vn.staff || [])
                    .filter((s) => s.id === staffId)
                    .map((s) => formatStaffRole(s.role));
                  const uniqueRoles = Array.from(new Set(matchedRoles));
                  const rating = formatRatingShort(vn.rating);
                  const year = formatReleaseYear(vn.released);

                  return (
                    <ScaleButton
                      key={vn.id}
                      style={styles.workCard}
                      onPress={() =>
                        navigation.push('Details', { vn, vnId: vn.id })
                      }
                    >
                      <SafeImage
                        uri={vn.image?.thumbnail || vn.image?.url}
                        sexual={vn.image?.sexual}
                        violence={vn.image?.violence}
                        style={styles.workCover}
                        compactBadge
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.workTitle} numberOfLines={2}>
                          {vn.title}
                        </Text>
                        <View style={styles.workMetaRow}>
                          {rating ? (
                            <View style={styles.ratingInline}>
                              <Star
                                color={colors.gold}
                                fill={colors.gold}
                                size={11}
                              />
                              <Text style={styles.ratingText}>{rating}</Text>
                            </View>
                          ) : null}
                          {year ? (
                            <Text style={styles.metaText}>{year}</Text>
                          ) : null}
                        </View>
                        {uniqueRoles.length > 0 ? (
                          <View style={styles.roleWrap}>
                            {uniqueRoles.slice(0, 3).map((r) => (
                              <View key={r} style={styles.roleChip}>
                                <Text style={styles.roleChipText}>{r}</Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                      <ChevronRight color={colors.textSubtle} size={18} />
                    </ScaleButton>
                  );
                })}

                {worksQuery.hasNextPage ? (
                  <TouchableOpacity
                    style={styles.loadMoreBtn}
                    onPress={() => worksQuery.fetchNextPage()}
                    disabled={worksQuery.isFetchingNextPage}
                  >
                    {worksQuery.isFetchingNextPage ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Text style={styles.loadMoreText}>Load More VNs</Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </>
            )}
          </View>
        ) : (
          <View style={styles.listSection}>
            {voicedQuery.isPending && voicedChars.length === 0 ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginTop: spacing.lg }}
              />
            ) : voicedQuery.isError && voicedChars.length === 0 ? (
              <View style={styles.errorBox}>
                <AlertCircle color={colors.error} size={22} />
                <Text style={styles.errorText}>
                  {voicedQuery.error instanceof Error
                    ? voicedQuery.error.message
                    : 'Failed to load voiced characters'}
                </Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => voicedQuery.refetch()}
                >
                  <RefreshCw color="#FFF" size={14} />
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : voicedChars.length === 0 ? (
              <Text style={styles.emptyText}>
                No voiced character roles listed.
              </Text>
            ) : (
              <>
                {voicedChars.map((ch) => {
                  const primaryVn = ch.vns?.[0];
                  return (
                    <ScaleButton
                      key={ch.id}
                      style={styles.workCard}
                      onPress={() =>
                        navigation.push('CharacterDetails', {
                          character: ch,
                          characterId: ch.id,
                          voiceActors: [
                            {
                              id: staffId,
                              name: displayName,
                              original: displayOriginal,
                            },
                          ],
                        })
                      }
                    >
                      <SafeImage
                        uri={ch.image?.url}
                        sexual={ch.image?.sexual}
                        violence={ch.image?.violence}
                        style={styles.charAvatar}
                        compactBadge
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.workTitle} numberOfLines={1}>
                          {ch.name}
                        </Text>
                        {ch.original ? (
                          <Text style={styles.metaText} numberOfLines={1}>
                            {ch.original}
                          </Text>
                        ) : null}
                        {primaryVn ? (
                          <Text style={styles.vnSubText} numberOfLines={1}>
                            {primaryVn.title}
                            {(ch.vns?.length ?? 0) > 1
                              ? ` +${(ch.vns?.length ?? 1) - 1} more`
                              : ''}
                          </Text>
                        ) : null}
                      </View>
                      <ChevronRight color={colors.textSubtle} size={18} />
                    </ScaleButton>
                  );
                })}

                {voicedQuery.hasNextPage ? (
                  <TouchableOpacity
                    style={styles.loadMoreBtn}
                    onPress={() => voicedQuery.fetchNextPage()}
                    disabled={voicedQuery.isFetchingNextPage}
                  >
                    {voicedQuery.isFetchingNextPage ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Text style={styles.loadMoreText}>
                        Load More Voiced Roles
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  headerTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.round,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    margin: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarBadge: {
    width: 58,
    height: 58,
    borderRadius: borderRadius.round,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  name: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '900',
  },
  originalName: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: spacing.sm,
  },
  idPill: {
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  idPillText: {
    color: colors.textSubtle,
    fontSize: 11,
    fontWeight: '700',
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  metaPillText: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: '700',
  },
  section: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  aliasChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  aliasText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  aliasSub: {
    color: colors.textSubtle,
    fontSize: 11,
  },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.secondaryBorder,
    borderRadius: borderRadius.round,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  linkChipText: {
    color: colors.secondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabBtnText: {
    color: colors.textMuted,
    fontSize: 13.5,
    fontWeight: '700',
  },
  tabBtnTextActive: {
    color: '#FFF',
  },
  listSection: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  workCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 4,
  },
  workCover: {
    width: 54,
    height: 74,
    borderRadius: borderRadius.sm,
  },
  charAvatar: {
    width: 54,
    height: 54,
    borderRadius: borderRadius.md,
  },
  workTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  workMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '800',
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  vnSubText: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  roleChip: {
    backgroundColor: colors.accentMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
  },
  roleChipText: {
    color: colors.accent,
    fontSize: 10.5,
    fontWeight: '700',
  },
  loadMoreBtn: {
    marginTop: spacing.xs,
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
  errorBox: {
    margin: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.error,
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorText: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: borderRadius.round,
  },
  retryText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
