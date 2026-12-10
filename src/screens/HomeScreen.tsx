import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  Award,
  Calendar,
  Clock,
  Flame,
  Quote as QuoteIcon,
  RefreshCw,
  Shield,
  ShieldOff,
  Sparkles,
  Star,
  Users,
  AlertCircle,
} from 'lucide-react-native';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  DiscoverCategory,
  VN,
  fetchRandomQuote,
  fetchVNsByCategory,
  fetchVndbStats,
} from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { VnCard } from '../components/VnCard';
import { SafeImage } from '../components/SafeImage';
import { stripBBCodePreview } from '../components/VndbText';
import { ScaleButton } from '../components/animations/ScaleButton';
import { VnGridSkeleton } from '../components/SkeletonLoader';
import { usePreferences } from '../context/PreferencesContext';
import { hapticSelection } from '../utils/haptics';
import {
  formatCompactNumber,
  formatLengthBadge,
  formatRating,
  formatReleaseYear,
} from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

type HomeScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'HomeTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

const CATEGORIES: {
  id: DiscoverCategory;
  label: string;
  badge: string;
  Icon: React.ComponentType<{ color?: string; size?: number }>;
}[] = [
  { id: 'top_rated', label: 'Top Rated', badge: 'Top Rated Spotlight', Icon: Award },
  { id: 'most_popular', label: 'Popular', badge: 'Most Popular', Icon: Flame },
  { id: 'new_releases', label: 'New Releases', badge: 'Recently Released', Icon: Sparkles },
  { id: 'upcoming', label: 'Upcoming', badge: 'Coming Soon', Icon: Calendar },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { blurNsfw, toggleBlurNsfw } = usePreferences();
  const [category, setCategory] = useState<DiscoverCategory>('top_rated');
  const [refreshing, setRefreshing] = useState(false);

  const categoryQuery = useInfiniteQuery({
    queryKey: queryKeys.vnCategory(category),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchVNsByCategory(category, pageParam, 21, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  const statsQuery = useQuery({
    queryKey: queryKeys.vnStats(),
    queryFn: ({ signal }) => fetchVndbStats(signal),
    staleTime: 15 * 60 * 1000,
  });

  const quoteQuery = useQuery({
    queryKey: queryKeys.randomQuote(),
    queryFn: ({ signal }) => fetchRandomQuote(signal),
    staleTime: Infinity,
  });

  const vns = useMemo(() => {
    const seen = new Set<string>();
    const list: VN[] = [];
    for (const page of categoryQuery.data?.pages ?? []) {
      for (const item of page.results) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      }
    }
    return list;
  }, [categoryQuery.data]);

  const stats = statsQuery.data ?? null;
  const quote = quoteQuery.data ?? null;
  const loading = categoryQuery.isPending && vns.length === 0;
  const loadingMore = categoryQuery.isFetchingNextPage;
  const error =
    categoryQuery.isError && vns.length === 0
      ? categoryQuery.error instanceof Error
        ? categoryQuery.error.message
        : 'Failed to fetch visual novels'
      : null;
  const loadMoreError =
    categoryQuery.isFetchNextPageError
      ? categoryQuery.error instanceof Error
        ? categoryQuery.error.message
        : 'Failed to load more titles'
      : null;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([categoryQuery.refetch(), quoteQuery.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }, [categoryQuery, quoteQuery]);

  const loadMore = useCallback(() => {
    if (
      !categoryQuery.isFetchingNextPage &&
      !categoryQuery.isPending &&
      categoryQuery.hasNextPage &&
      !categoryQuery.isFetchNextPageError
    ) {
      categoryQuery.fetchNextPage();
    }
  }, [categoryQuery]);

  const handleOpenVn = useCallback(
    (vn: VN) => {
      navigation.navigate('Details', { vn, vnId: vn.id });
    },
    [navigation]
  );

  const renderVnItem = useCallback(
    ({ item, index }: { item: VN; index: number }) => (
      <VnCard vn={item} index={index} onPressVn={handleOpenVn} />
    ),
    [handleOpenVn]
  );

  const featuredVn = vns.length > 0 ? vns[0] : null;
  const gridVns = vns.length > 1 ? vns.slice(1) : [];
  const activeMeta =
    CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

  // Pass a memoized element (not an inline function) so FlatList does not remount the hero on updates
  const listHeader = useMemo(
    () => (
      <View style={styles.listHeader}>
        {/* Featured Spotlight Hero */}
        {featuredVn && (
          <ScaleButton
            style={styles.heroCard}
            activeScale={0.98}
            onPress={() => handleOpenVn(featuredVn)}
            accessibilityLabel={`Featured visual novel: ${featuredVn.title}`}
          >
            <SafeImage
              uri={featuredVn.image?.url}
              sexual={featuredVn.image?.sexual}
              violence={featuredVn.image?.violence}
              style={styles.heroImage}
              compactBadge
            />
            <LinearGradient
              pointerEvents="none"
              colors={[
                'rgba(9, 9, 15, 0.25)',
                'rgba(9, 9, 15, 0.78)',
                'rgba(9, 9, 15, 0.98)',
              ]}
              locations={[0, 0.5, 1]}
              style={styles.heroGradient}
            />

            <View style={styles.heroTopRow} pointerEvents="none">
              <View style={styles.spotlightBadge}>
                <Sparkles color={colors.primary} size={12} />
                <Text style={styles.spotlightText}>{activeMeta.badge}</Text>
              </View>
              {featuredVn.rating ? (
                <View style={styles.heroRatingPill}>
                  <Star color={colors.gold} fill={colors.gold} size={13} />
                  <Text style={styles.heroRatingValue}>
                    {formatRating(featuredVn.rating)}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.heroBody} pointerEvents="none">
              <Text style={styles.heroTitle} numberOfLines={2}>
                {featuredVn.title}
              </Text>
              {featuredVn.developers?.[0]?.name ? (
                <Text style={styles.heroDev} numberOfLines={1}>
                  {featuredVn.developers.map((d) => d.name).join(' · ')}
                </Text>
              ) : null}

              {featuredVn.description ? (
                <Text style={styles.heroSynopsis} numberOfLines={2}>
                  {stripBBCodePreview(featuredVn.description)}
                </Text>
              ) : null}

              <View style={styles.heroMetaPills}>
                {formatReleaseYear(featuredVn.released) ? (
                  <View style={styles.metaChip}>
                    <Calendar color={colors.textMuted} size={11} />
                    <Text style={styles.metaChipText}>
                      {formatReleaseYear(featuredVn.released)}
                    </Text>
                  </View>
                ) : null}
                {formatLengthBadge(featuredVn.length, featuredVn.length_minutes) ? (
                  <View style={styles.metaChip}>
                    <Clock color={colors.secondary} size={11} />
                    <Text style={[styles.metaChipText, { color: colors.secondary }]}>
                      {formatLengthBadge(
                        featuredVn.length,
                        featuredVn.length_minutes
                      )}
                    </Text>
                  </View>
                ) : null}
                {featuredVn.votecount ? (
                  <View style={styles.metaChip}>
                    <Users color={colors.textMuted} size={11} />
                    <Text style={styles.metaChipText}>
                      {formatCompactNumber(featuredVn.votecount)} votes
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </ScaleButton>
        )}

        {/* Random Quote Banner */}
        {quote && (
          <View style={styles.quoteCard}>
            <View style={styles.quoteHeader}>
              <View style={styles.quoteLabelRow}>
                <QuoteIcon color={colors.accent} size={13} />
                <Text style={styles.quoteLabel}>VNDB Quote</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  hapticSelection();
                  quoteQuery.refetch();
                }}
                style={styles.quoteRefreshBtn}
                disabled={quoteQuery.isFetching}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Load another random quote"
              >
                <RefreshCw
                  color={quoteQuery.isFetching ? colors.textSubtle : colors.textMuted}
                  size={14}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (quote.vn?.id) {
                  navigation.navigate('Details', { vnId: quote.vn.id });
                }
              }}
            >
              <Text style={styles.quoteText} numberOfLines={3}>
                “{quote.quote}”
              </Text>
              {quote.vn?.title ? (
                <Text style={styles.quoteSource} numberOfLines={1}>
                  — {quote.character?.name ? `${quote.character.name}, ` : ''}
                  {quote.vn.title}
                </Text>
              ) : null}
            </TouchableOpacity>
          </View>
        )}

        {/* Section Title */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Explore {activeMeta.label}</Text>
          {stats ? (
            <Text style={styles.statsPill}>
              {formatCompactNumber(stats.vn)} VNs · {formatCompactNumber(stats.chars)} Chars
            </Text>
          ) : null}
        </View>
      </View>
    ),
    [
      featuredVn,
      activeMeta.badge,
      activeMeta.label,
      quote,
      quoteQuery,
      stats,
      handleOpenVn,
      navigation,
    ]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* App Header */}
      <View style={styles.header}>
        <View>
          <View style={styles.brandRow}>
            <View style={styles.brandTag}>
              <Text style={styles.brandTagText}>VNDB</Text>
            </View>
            <Text style={styles.headerTitle}>Discover</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.sfwButton, blurNsfw && styles.sfwButtonActive]}
          onPress={() => {
            hapticSelection();
            toggleBlurNsfw();
          }}
          activeOpacity={0.8}
          accessibilityRole="switch"
          accessibilityState={{ checked: blurNsfw }}
          accessibilityLabel={
            blurNsfw ? 'Safe Mode enabled, tap to disable' : 'Safe Mode disabled, tap to enable'
          }
        >
          {blurNsfw ? (
            <Shield color={colors.success} size={15} />
          ) : (
            <ShieldOff color={colors.warning} size={15} />
          )}
          <Text
            style={[
              styles.sfwText,
              { color: blurNsfw ? colors.success : colors.warning },
            ]}
          >
            {blurNsfw ? 'Safe' : '18+'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Category Pills */}
      <View style={styles.categoriesWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesContent}
        >
          {CATEGORIES.map(({ id, label, Icon }) => {
            const active = category === id;
            return (
              <ScaleButton
                key={id}
                style={[styles.categoryPill, active && styles.categoryPillActive]}
                onPress={() => {
                  if (id !== category) {
                    hapticSelection();
                    setCategory(id);
                  }
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${label} visual novels`}
              >
                <Icon
                  color={active ? '#FFFFFF' : colors.textMuted}
                  size={14}
                />
                <Text
                  style={[
                    styles.categoryText,
                    active && styles.categoryTextActive,
                  ]}
                >
                  {label}
                </Text>
              </ScaleButton>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content */}
      {loading ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <VnGridSkeleton showHero />
        </ScrollView>
      ) : error ? (
        <View style={styles.centerContainer}>
          <AlertCircle color={colors.error} size={36} />
          <Text style={styles.errorTitle}>Unable to load visual novels</Text>
          <Text style={styles.errorText} selectable>
            {error}
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => categoryQuery.refetch()}
          >
            <RefreshCw color="#FFF" size={16} />
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={gridVns}
          keyExtractor={(item) => item.id}
          numColumns={2}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.45}
          initialNumToRender={8}
          maxToRenderPerBatch={10}
          windowSize={7}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            !featuredVn ? (
              <View style={styles.centerContainer}>
                <Sparkles color={colors.textSubtle} size={32} />
                <Text style={styles.errorTitle}>No visual novels found</Text>
                <Text style={styles.errorText}>
                  Pull down to refresh or try another category.
                </Text>
              </View>
            ) : null
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.footerText}>Loading more titles...</Text>
              </View>
            ) : loadMoreError ? (
              <View style={styles.footerLoader}>
                <Text style={styles.footerText}>{loadMoreError}</Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => categoryQuery.fetchNextPage()}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading more titles"
                >
                  <RefreshCw color={colors.text} size={14} />
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ height: spacing.lg }} />
            )
          }
          renderItem={renderVnItem}
        />
      )}
    </SafeAreaView>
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandTag: {
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  brandTagText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
  },
  sfwButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.warningMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: borderRadius.round,
  },
  sfwButtonActive: {
    backgroundColor: colors.successMuted,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  sfwText: {
    fontSize: 12,
    fontWeight: '700',
  },
  categoriesWrapper: {
    paddingBottom: spacing.sm,
  },
  categoriesContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.round,
  },
  categoryPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  listContainer: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xl,
  },
  listHeader: {
    paddingHorizontal: spacing.xs + 2,
    paddingTop: spacing.xs,
  },
  heroCard: {
    height: 230,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginBottom: spacing.md,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroTopRow: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  spotlightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(9, 9, 15, 0.82)',
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.round,
  },
  spotlightText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  heroRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(9, 9, 15, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 184, 0, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.round,
  },
  heroRatingValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  heroBody: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,
  },
  heroTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  heroDev: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  heroSynopsis: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 10,
  },
  heroMetaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  metaChipText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  quoteCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  quoteLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quoteLabel: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  quoteRefreshBtn: {
    padding: 4,
  },
  quoteText: {
    color: colors.text,
    fontSize: 13.5,
    fontStyle: 'italic',
    lineHeight: 20,
    marginBottom: 6,
  },
  quoteSource: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  statsPill: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  errorTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  errorText: {
    color: colors.textMuted,
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
    borderRadius: borderRadius.round,
  },
  retryText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
