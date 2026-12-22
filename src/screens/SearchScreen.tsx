import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  Clock,
  Compass,
  Minus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag as TagIcon,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Character,
  VN,
  searchCharacters,
  searchVNsAdvanced,
} from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { VnCard } from '../components/VnCard';
import { ScaleButton } from '../components/animations/ScaleButton';
import { VnGridSkeleton } from '../components/SkeletonLoader';
import { CharacterResultCard } from '../components/search/CharacterResultCard';
import {
  SearchFilterModal,
  SearchFilterState,
  SortOption,
  TagSelection,
} from '../components/search/SearchFilterModal';
import { usePreferences } from '../context/PreferencesContext';
import {
  FILTER_LENGTHS,
  formatDevStatus,
  formatLanguage,
  formatPlatform,
} from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

type SearchScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'SearchTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

type SearchMode = 'vn' | 'character';

const DISCOVERY_PRESETS: {
  title: string;
  subtitle: string;
  color: string;
  apply: {
    language?: string | null;
    platform?: string | null;
    length?: number | null;
    tag?: TagSelection | null;
    minYear?: number | null;
    maxYear?: number | null;
    minRating?: number | null;
    sort?: SortOption;
  };
}[] = [
  {
    title: 'English Classics',
    subtitle: 'Top rated in English',
    color: colors.primary,
    apply: { language: 'en', sort: 'rating' },
  },
  {
    title: 'Mystery & Suspense',
    subtitle: 'Plot twists & whodunits',
    color: colors.secondary,
    apply: { tag: { id: 'g19', name: 'Mystery' }, sort: 'rating' },
  },
  {
    title: 'Sci-Fi Epics',
    subtitle: 'Futuristic & time travel',
    color: colors.accent,
    apply: { tag: { id: 'g105', name: 'Science Fiction' }, sort: 'rating' },
  },
  {
    title: 'Short & Sweet',
    subtitle: 'Finish in 2–10 hours',
    color: colors.success,
    apply: { length: 2, sort: 'rating' },
  },
  {
    title: '2020s Masterpieces',
    subtitle: '8.0+ rated modern gems',
    color: colors.gold,
    apply: { minYear: 2020, minRating: 8.0, sort: 'rating' },
  },
  {
    title: 'Nintendo Switch',
    subtitle: 'Playable on Switch',
    color: colors.info,
    apply: { platform: 'swi', sort: 'rating' },
  },
];

function formatYearRangeLabel(
  minYear: number | null,
  maxYear: number | null
): string | null {
  if (minYear !== null && maxYear !== null) {
    return minYear === maxYear ? `${minYear}` : `${minYear}–${maxYear}`;
  }
  if (minYear !== null) return `${minYear}+`;
  if (maxYear !== null) return `≤ ${maxYear}`;
  return null;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({
  navigation,
  route,
}) => {
  const insets = useSafeAreaInsets();
  const {
    defaultSpoilerLevel,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = usePreferences();

  const [mode, setMode] = useState<SearchMode>('vn');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState<SortOption>('rating');
  const [sortExplicit, setSortExplicit] = useState(false);
  const [platform, setPlatform] = useState<string | null>(null);
  const [language, setLanguage] = useState<string | null>(null);
  const [length, setLength] = useState<number | null>(null);
  const [devStatus, setDevStatus] = useState<number | null>(null);
  const [includeTags, setIncludeTags] = useState<TagSelection[]>([]);
  const [excludeTags, setExcludeTags] = useState<TagSelection[]>([]);
  const [minYear, setMinYear] = useState<number | null>(null);
  const [maxYear, setMaxYear] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [selectedProducer, setSelectedProducer] =
    useState<TagSelection | null>(null);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  // Debounce free-text input before triggering cached TanStack Query requests
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setDebouncedQuery('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 360);
    return () => clearTimeout(timer);
  }, [query]);

  // React to navigation params (e.g. tapping a tag, platform, language, or developer from DetailsScreen)
  useEffect(() => {
    const params = route.params;
    if (!params) return;

    const hasIncomingFilter = Boolean(
      params.initialTagId ||
        params.initialPlatform ||
        params.initialLanguage ||
        params.initialProducerId ||
        params.initialQuery !== undefined
    );
    if (!hasIncomingFilter) return;

    // Reset stale filters so cross-navigation lands on a clean scoped query
    const nextQuery = params.initialQuery ?? '';
    setMode('vn');
    setQuery(nextQuery);
    setDebouncedQuery(nextQuery.trim());
    setIncludeTags(
      params.initialTagId
        ? [
            {
              id: params.initialTagId,
              name: params.initialTagName || params.initialTagId,
            },
          ]
        : []
    );
    setExcludeTags([]);
    setMinYear(null);
    setMaxYear(null);
    setMinRating(null);
    setPlatform(params.initialPlatform ?? null);
    setLanguage(params.initialLanguage ?? null);
    setSelectedProducer(
      params.initialProducerId
        ? {
            id: params.initialProducerId,
            name: params.initialProducerName || params.initialProducerId,
          }
        : null
    );
    setLength(null);
    setDevStatus(null);
    setSort('rating');
    setSortExplicit(false);
  }, [route.params]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (platform) count++;
    if (language) count++;
    if (length) count++;
    if (devStatus !== null) count++;
    count += includeTags.length;
    count += excludeTags.length;
    if (minYear !== null || maxYear !== null) count++;
    if (minRating !== null) count++;
    if (selectedProducer) count++;
    return count;
  }, [
    platform,
    language,
    length,
    devStatus,
    includeTags.length,
    excludeTags.length,
    minYear,
    maxYear,
    minRating,
    selectedProducer,
  ]);

  const hasActiveSearch =
    debouncedQuery.length > 0 || (mode === 'vn' && activeFilterCount > 0);

  const effectiveSort: SortOption =
    !sortExplicit && debouncedQuery.length > 0 && activeFilterCount === 0
      ? 'searchrank'
      : sort;

  const includeTagIds = useMemo(
    () => includeTags.map((t) => t.id),
    [includeTags]
  );
  const excludeTagIds = useMemo(
    () => excludeTags.map((t) => t.id),
    [excludeTags]
  );

  const vnSearchParams = useMemo(
    () => ({
      query: debouncedQuery,
      sort: effectiveSort,
      platform,
      language,
      length,
      includeTagIds,
      excludeTagIds,
      minYear,
      maxYear,
      minRating,
      producerId: selectedProducer?.id || null,
      devStatus,
    }),
    [
      debouncedQuery,
      effectiveSort,
      platform,
      language,
      length,
      includeTagIds,
      excludeTagIds,
      minYear,
      maxYear,
      minRating,
      selectedProducer?.id,
      devStatus,
    ]
  );

  const vnSearchQuery = useInfiniteQuery({
    queryKey: queryKeys.vnSearch(vnSearchParams),
    enabled: mode === 'vn' && hasActiveSearch,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      searchVNsAdvanced({
        ...vnSearchParams,
        page: pageParam,
        signal,
      }),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  const charSearchQuery = useInfiniteQuery({
    queryKey: queryKeys.characterSearch(debouncedQuery),
    enabled: mode === 'character' && debouncedQuery.length > 0,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      searchCharacters(debouncedQuery, pageParam, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  const vns = useMemo(() => {
    const seen = new Set<string>();
    const list: VN[] = [];
    for (const page of vnSearchQuery.data?.pages ?? []) {
      for (const item of page.results) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      }
    }
    return list;
  }, [vnSearchQuery.data]);

  const characters = useMemo(() => {
    const seen = new Set<string>();
    const list: Character[] = [];
    for (const page of charSearchQuery.data?.pages ?? []) {
      for (const item of page.results) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      }
    }
    return list;
  }, [charSearchQuery.data]);

  const activeQuery = mode === 'vn' ? vnSearchQuery : charSearchQuery;
  const activeCount = mode === 'vn' ? vns.length : characters.length;
  const loading = activeQuery.isPending && activeCount === 0;
  const loadingMore = activeQuery.isFetchingNextPage;
  const error =
    activeQuery.isError && activeCount === 0
      ? activeQuery.error instanceof Error
        ? activeQuery.error.message
        : 'Search failed'
      : null;
  const loadMoreError = activeQuery.isFetchNextPageError
    ? activeQuery.error instanceof Error
      ? activeQuery.error.message
      : 'Failed to load more results'
    : null;

  const filterState: SearchFilterState = useMemo(
    () => ({
      sort,
      sortExplicit,
      platform,
      language,
      length,
      devStatus,
      includeTags,
      excludeTags,
      minYear,
      maxYear,
      minRating,
      producer: selectedProducer,
    }),
    [
      sort,
      sortExplicit,
      platform,
      language,
      length,
      devStatus,
      includeTags,
      excludeTags,
      minYear,
      maxYear,
      minRating,
      selectedProducer,
    ]
  );

  const handleApplyFilters = useCallback((next: SearchFilterState) => {
    setSort(next.sort);
    setSortExplicit(next.sortExplicit);
    setPlatform(next.platform);
    setLanguage(next.language);
    setLength(next.length);
    setDevStatus(next.devStatus);
    setIncludeTags(next.includeTags);
    setExcludeTags(next.excludeTags);
    setMinYear(next.minYear);
    setMaxYear(next.maxYear);
    setMinRating(next.minRating);
    setSelectedProducer(next.producer);
    setFilterModalVisible(false);
  }, []);

  const resetAllFilters = useCallback(() => {
    setPlatform(null);
    setLanguage(null);
    setLength(null);
    setDevStatus(null);
    setIncludeTags([]);
    setExcludeTags([]);
    setMinYear(null);
    setMaxYear(null);
    setMinRating(null);
    setSelectedProducer(null);
    setSort('rating');
    setSortExplicit(false);
  }, []);

  const applyPreset = (preset: (typeof DISCOVERY_PRESETS)[number]) => {
    setMode('vn');
    setQuery('');
    setDebouncedQuery('');
    setPlatform(preset.apply.platform ?? null);
    setLanguage(preset.apply.language ?? null);
    setLength(preset.apply.length ?? null);
    setIncludeTags(preset.apply.tag ? [preset.apply.tag] : []);
    setExcludeTags([]);
    setMinYear(preset.apply.minYear ?? null);
    setMaxYear(preset.apply.maxYear ?? null);
    setMinRating(preset.apply.minRating ?? null);
    setSelectedProducer(null);
    setDevStatus(null);
    setSort(preset.apply.sort ?? 'rating');
    setSortExplicit(false);
  };

  const commitRecentSearch = useCallback(() => {
    const clean = query.trim();
    if (clean.length >= 2) {
      addRecentSearch(clean);
    }
  }, [query, addRecentSearch]);

  const loadMore = useCallback(() => {
    if (
      !activeQuery.isFetchingNextPage &&
      !activeQuery.isPending &&
      activeQuery.hasNextPage &&
      !activeQuery.isFetchNextPageError
    ) {
      activeQuery.fetchNextPage();
    }
  }, [activeQuery]);

  const handleOpenVn = useCallback(
    (vn: VN) => {
      commitRecentSearch();
      navigation.navigate('Details', { vn, vnId: vn.id });
    },
    [commitRecentSearch, navigation]
  );

  const handleOpenCharacter = useCallback(
    (character: Character) => {
      commitRecentSearch();
      navigation.navigate('CharacterDetails', {
        character,
        characterId: character.id,
      });
    },
    [commitRecentSearch, navigation]
  );

  const renderVnItem = useCallback(
    ({ item, index }: { item: VN; index: number }) => (
      <VnCard vn={item} index={index} onPressVn={handleOpenVn} />
    ),
    [handleOpenVn]
  );

  const renderCharacterItem = useCallback(
    ({ item }: { item: Character }) => (
      <CharacterResultCard
        character={item}
        defaultSpoilerLevel={defaultSpoilerLevel}
        onPress={handleOpenCharacter}
      />
    ),
    [defaultSpoilerLevel, handleOpenCharacter]
  );

  const yearRangeLabel = formatYearRangeLabel(minYear, maxYear);

  const renderDiscoveryEmptyState = () => (
    <ScrollView
      contentContainerStyle={styles.discoveryScroll}
      showsVerticalScrollIndicator={false}
    >
      {recentSearches.length > 0 && (
        <View style={styles.discoverySection}>
          <View style={styles.discoverySectionHeader}>
            <View style={styles.discoveryTitleRow}>
              <Clock color={colors.textMuted} size={15} />
              <Text style={styles.discoverySectionTitle}>Recent Searches</Text>
            </View>
            <TouchableOpacity onPress={clearRecentSearches}>
              <Text style={styles.clearLink}>Clear</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.recentWrap}>
            {recentSearches.map((term) => (
              <View key={term} style={styles.recentPill}>
                <TouchableOpacity onPress={() => setQuery(term)}>
                  <Text style={styles.recentText}>{term}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => removeRecentSearch(term)}
                  hitSlop={6}
                >
                  <X color={colors.textMuted} size={13} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}

      {mode === 'vn' ? (
        <View style={styles.discoverySection}>
          <View style={styles.discoveryTitleRow}>
            <Compass color={colors.primary} size={16} />
            <Text style={styles.discoverySectionTitle}>Quick Collections</Text>
          </View>

          <View style={styles.presetGrid}>
            {DISCOVERY_PRESETS.map((preset) => (
              <ScaleButton
                key={preset.title}
                style={styles.presetCard}
                onPress={() => applyPreset(preset)}
              >
                <View
                  style={[
                    styles.presetDot,
                    { backgroundColor: preset.color },
                  ]}
                />
                <Text style={styles.presetTitle}>{preset.title}</Text>
                <Text style={styles.presetSubtitle}>{preset.subtitle}</Text>
              </ScaleButton>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.charEmptyHint}>
          <UserIcon color={colors.accent} size={36} />
          <Text style={styles.charEmptyTitle}>Search VNDB Characters</Text>
          <Text style={styles.charEmptySubtitle}>
            Look up protagonists, heroines, and side characters by romanized or
            original Japanese name.
          </Text>
        </View>
      )}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Search</Text>

        {/* Mode Toggle */}
        <View style={styles.modeSwitch}>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'vn' && styles.modeBtnActive]}
            onPress={() => setMode('vn')}
          >
            <BookOpen
              color={mode === 'vn' ? '#FFF' : colors.textMuted}
              size={14}
            />
            <Text
              style={[styles.modeText, mode === 'vn' && styles.modeTextActive]}
            >
              Visual Novels
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.modeBtn,
              mode === 'character' && styles.modeBtnActive,
            ]}
            onPress={() => setMode('character')}
          >
            <UserIcon
              color={mode === 'character' ? '#FFF' : colors.textMuted}
              size={14}
            />
            <Text
              style={[
                styles.modeText,
                mode === 'character' && styles.modeTextActive,
              ]}
            >
              Characters
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Bar + Filter Button */}
        <View style={styles.searchRow}>
          <View style={styles.searchBarContainer}>
            <Search
              color={colors.textMuted}
              size={18}
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder={
                mode === 'vn'
                  ? 'Titles, aliases, studios...'
                  : 'Search characters by name...'
              }
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={commitRecentSearch}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery('')}
                style={styles.clearBtn}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search query"
              >
                <X color={colors.textMuted} size={16} />
              </TouchableOpacity>
            )}
          </View>

          {mode === 'vn' && (
            <TouchableOpacity
              style={[
                styles.filterTrigger,
                activeFilterCount > 0 && styles.filterTriggerActive,
              ]}
              onPress={() => setFilterModalVisible(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open filter and sort options"
            >
              <SlidersHorizontal
                color={activeFilterCount > 0 ? '#FFF' : colors.text}
                size={18}
              />
              {activeFilterCount > 0 && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>
                    {activeFilterCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Active Filter Chips */}
        {mode === 'vn' && activeFilterCount > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.activeChipsRow}
          >
            {includeTags.map((tag) => (
              <TouchableOpacity
                key={`inc-${tag.id}`}
                style={[styles.activeChip, styles.activeChipTag]}
                onPress={() =>
                  setIncludeTags((prev) => prev.filter((t) => t.id !== tag.id))
                }
              >
                <TagIcon color={colors.primary} size={12} />
                <Text style={styles.activeChipText}>{tag.name}</Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            ))}

            {excludeTags.map((tag) => (
              <TouchableOpacity
                key={`exc-${tag.id}`}
                style={[styles.activeChip, styles.activeChipExclude]}
                onPress={() =>
                  setExcludeTags((prev) => prev.filter((t) => t.id !== tag.id))
                }
              >
                <Minus color={colors.error} size={12} />
                <Text style={styles.activeChipExcludeText}>{tag.name}</Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            ))}

            {yearRangeLabel && (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => {
                  setMinYear(null);
                  setMaxYear(null);
                }}
              >
                <Calendar color={colors.secondary} size={12} />
                <Text style={styles.activeChipText}>{yearRangeLabel}</Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}

            {minRating !== null && (
              <TouchableOpacity
                style={[styles.activeChip, styles.activeChipRating]}
                onPress={() => setMinRating(null)}
              >
                <Star color={colors.gold} size={12} fill={colors.gold} />
                <Text style={styles.activeChipRatingText}>
                  {minRating.toFixed(1)}+
                </Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}

            {selectedProducer && (
              <TouchableOpacity
                style={[styles.activeChip, styles.activeChipTag]}
                onPress={() => setSelectedProducer(null)}
              >
                <Building2 color={colors.secondary} size={12} />
                <Text style={styles.activeChipText}>
                  {selectedProducer.name}
                </Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}
            {language && (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => setLanguage(null)}
              >
                <Text style={styles.activeChipText}>
                  {formatLanguage(language)}
                </Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}
            {platform && (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => setPlatform(null)}
              >
                <Text style={styles.activeChipText}>
                  {formatPlatform(platform)}
                </Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}
            {length && (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => setLength(null)}
              >
                <Text style={styles.activeChipText}>
                  {FILTER_LENGTHS.find((l) => l.id === length)?.label}
                </Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}
            {devStatus !== null && (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => setDevStatus(null)}
              >
                <Text style={styles.activeChipText}>
                  {formatDevStatus(devStatus)?.label || 'Status'}
                </Text>
                <X color={colors.textMuted} size={12} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.resetChip}
              onPress={resetAllFilters}
            >
              <RotateCcw color={colors.textMuted} size={12} />
              <Text style={styles.resetChipText}>Reset</Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>

      {/* Results Body */}
      {!hasActiveSearch ? (
        renderDiscoveryEmptyState()
      ) : loading ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <VnGridSkeleton />
        </ScrollView>
      ) : error ? (
        <View style={styles.centerContainer}>
          <AlertCircle color={colors.error} size={34} />
          <Text style={styles.emptyTitle}>Search failed</Text>
          <Text style={styles.errorText} selectable>
            {error}
          </Text>
          <TouchableOpacity
            style={styles.emptyResetBtn}
            onPress={() => activeQuery.refetch()}
            accessibilityRole="button"
            accessibilityLabel="Retry search"
          >
            <RefreshCw color={colors.primary} size={14} />
            <Text style={styles.emptyResetText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : mode === 'vn' ? (
        vns.length === 0 ? (
          <View style={styles.centerContainer}>
            <Sparkles color={colors.textSubtle} size={32} />
            <Text style={styles.emptyTitle}>No visual novels matched</Text>
            <Text style={styles.emptyText}>
              Try adjusting your search query or clearing active filters.
            </Text>
            {activeFilterCount > 0 && (
              <TouchableOpacity
                style={styles.emptyResetBtn}
                onPress={resetAllFilters}
              >
                <Text style={styles.emptyResetText}>Clear Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <FlatList
            data={vns}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            onEndReached={loadMore}
            onEndReachedThreshold={0.45}
            initialNumToRender={8}
            maxToRenderPerBatch={10}
            windowSize={7}
            ListFooterComponent={
              loadingMore ? (
                <View style={styles.footerLoader}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : loadMoreError ? (
                <View style={styles.footerLoader}>
                  <Text style={styles.errorText}>{loadMoreError}</Text>
                  <TouchableOpacity
                    style={styles.emptyResetBtn}
                    onPress={() => activeQuery.fetchNextPage()}
                  >
                    <Text style={styles.emptyResetText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ height: spacing.lg }} />
              )
            }
            renderItem={renderVnItem}
          />
        )
      ) : characters.length === 0 ? (
        <View style={styles.centerContainer}>
          <UserIcon color={colors.textSubtle} size={32} />
          <Text style={styles.emptyTitle}>No characters found</Text>
          <Text style={styles.emptyText}>
            Try another spelling or search by surname / given name.
          </Text>
        </View>
      ) : (
        <FlatList
          data={characters}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.charListContainer}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          onEndReached={loadMore}
          onEndReachedThreshold={0.45}
          initialNumToRender={10}
          maxToRenderPerBatch={12}
          windowSize={7}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : loadMoreError ? (
              <View style={styles.footerLoader}>
                <Text style={styles.errorText}>{loadMoreError}</Text>
                <TouchableOpacity
                  style={styles.emptyResetBtn}
                  onPress={() => activeQuery.fetchNextPage()}
                >
                  <Text style={styles.emptyResetText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ height: spacing.lg }} />
            )
          }
          renderItem={renderCharacterItem}
        />
      )}

      {/* Modular Filter Modal (staged draft state — applies on confirm) */}
      <SearchFilterModal
        visible={filterModalVisible}
        initialState={filterState}
        bottomInset={insets.bottom}
        onClose={() => setFilterModalVisible(false)}
        onApply={handleApplyFilters}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
    marginBottom: spacing.sm + 2,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm + 2,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: borderRadius.sm + 2,
  },
  modeBtnActive: {
    backgroundColor: colors.primary,
  },
  modeText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  modeTextActive: {
    color: '#FFFFFF',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBarContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
  },
  clearBtn: {
    padding: 4,
  },
  filterTrigger: {
    width: 46,
    height: 46,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterTriggerActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    color: '#09090F',
    fontSize: 10,
    fontWeight: '900',
  },
  activeChipsRow: {
    paddingTop: spacing.sm + 2,
    gap: spacing.sm,
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.round,
  },
  activeChipTag: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryMuted,
  },
  activeChipExclude: {
    borderColor: colors.error,
    backgroundColor: colors.errorMuted,
  },
  activeChipRating: {
    borderColor: colors.gold,
    backgroundColor: colors.goldMuted,
  },
  activeChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  activeChipExcludeText: {
    color: colors.error,
    fontSize: 12,
    fontWeight: '700',
  },
  activeChipRatingText: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '700',
  },
  resetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resetChipText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  discoveryScroll: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  discoverySection: {
    marginBottom: spacing.lg,
  },
  discoverySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  discoveryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: spacing.sm,
  },
  discoverySectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  clearLink: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  recentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  recentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
  },
  recentText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
  presetCard: {
    width: '47%',
    margin: '1.5%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  presetDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: spacing.sm,
  },
  presetTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '800',
    marginBottom: 3,
  },
  presetSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  charEmptyHint: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  charEmptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  charEmptySubtitle: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },
  listContainer: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xl,
  },
  charListContainer: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13.5,
    textAlign: 'center',
  },
  emptyResetBtn: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderRadius: borderRadius.round,
  },
  emptyResetText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    textAlign: 'center',
  },
  footerLoader: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
});
