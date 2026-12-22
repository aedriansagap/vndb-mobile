import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  ScrollView,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Clock,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react-native';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { UserListEntry, fetchUserList } from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { BookmarkedVN, useBookmarks } from '../context/BookmarksContext';
import { TokenLoginCard } from '../components/profile/TokenLoginCard';
import {
  PreferencesCard,
  PreferencesModal,
} from '../components/profile/PreferencesModal';
import { ScoreDistributionBar } from '../components/profile/ScoreDistributionBar';
import {
  LABEL_COLOR_MAP,
  UserListRow,
} from '../components/profile/UserListRow';
import { BookmarkRow } from '../components/profile/BookmarkRow';
import { hapticSelection, hapticWarning } from '../utils/haptics';
import { formatMinutes } from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

type ProfileScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

type ListSort = 'lastmod' | 'vote' | 'rating' | 'title';

const LIST_SORTS: { id: ListSort; label: string }[] = [
  { id: 'lastmod', label: 'Recent' },
  { id: 'vote', label: 'My Score' },
  { id: 'rating', label: 'VNDB Rating' },
  { id: 'title', label: 'Title' },
];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const {
    token,
    authInfo,
    userInfo,
    labels,
    isLoading: authLoading,
    authError,
    signIn,
    signOut,
    refreshProfile,
    refreshLabels,
  } = useAuth();
  const { bookmarks, removeBookmark, clearBookmarks } = useBookmarks();

  const [tokenInput, setTokenInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [activeView, setActiveView] = useState<'list' | 'bookmarks'>('list');
  const [listSearch, setListSearch] = useState('');
  const [selectedLabelId, setSelectedLabelId] = useState<number | null>(null);
  const [listSort, setListSort] = useState<ListSort>('lastmod');
  const [refreshing, setRefreshing] = useState(false);
  const [prefsModalVisible, setPrefsModalVisible] = useState(false);

  const listQuery = useInfiniteQuery({
    queryKey: queryKeys.userList(authInfo?.id || '', selectedLabelId, listSort),
    enabled: Boolean(token && authInfo?.id),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchUserList(token!, authInfo!.id, {
        page: pageParam,
        results: 30,
        labelId: selectedLabelId,
        sort: listSort,
        reverse: listSort !== 'title',
        signal,
      }),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  const userList = useMemo(() => {
    const seen = new Set<string>();
    const list: UserListEntry[] = [];
    for (const page of listQuery.data?.pages ?? []) {
      for (const item of page.results || []) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      }
    }
    return list;
  }, [listQuery.data]);

  const trimmedListSearch = listSearch.trim().toLowerCase();
  const filteredUserList = useMemo(() => {
    if (!trimmedListSearch) return userList;
    return userList.filter((item) => {
      const title = item.vn?.title?.toLowerCase() || '';
      const altTitle = item.vn?.alttitle?.toLowerCase() || '';
      const notes = item.notes?.toLowerCase() || '';
      const id = item.id.toLowerCase();
      return (
        title.includes(trimmedListSearch) ||
        altTitle.includes(trimmedListSearch) ||
        notes.includes(trimmedListSearch) ||
        id.includes(trimmedListSearch)
      );
    });
  }, [userList, trimmedListSearch]);

  const loadingList = listQuery.isPending && userList.length === 0;
  const loadingMore = listQuery.isFetchingNextPage;
  const listError =
    listQuery.isError && userList.length === 0
      ? listQuery.error instanceof Error
        ? listQuery.error.message
        : 'Failed to load your VN list.'
      : null;
  const loadMoreError = listQuery.isFetchNextPageError
    ? listQuery.error instanceof Error
      ? listQuery.error.message
      : 'Failed to load more entries.'
    : null;

  const handleLogin = async () => {
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    setSubmittingLogin(true);
    setLoginError(null);
    try {
      await signIn(cleaned);
      setTokenInput('');
    } catch (err: unknown) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Invalid token. Generate a personal access token at vndb.org/u/tokens.'
      );
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleLogout = async () => {
    hapticWarning();
    await signOut();
    qc.removeQueries({ queryKey: ['userList'] });
    qc.removeQueries({ queryKey: ['userListEntry'] });
    setSelectedLabelId(null);
    setListSearch('');
    setActiveView('list');
    setTokenInput('');
    setLoginError(null);
  };

  const handleRefresh = useCallback(async () => {
    if (!token) return;
    if (!authInfo?.id) {
      refreshProfile();
      return;
    }
    setRefreshing(true);
    try {
      await Promise.all([refreshLabels(), listQuery.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }, [token, authInfo?.id, refreshProfile, refreshLabels, listQuery]);

  const handleLoadMore = useCallback(() => {
    if (
      !token ||
      !authInfo?.id ||
      listQuery.isFetchingNextPage ||
      listQuery.isPending ||
      !listQuery.hasNextPage ||
      listQuery.isFetchNextPageError
    ) {
      return;
    }
    listQuery.fetchNextPage();
  }, [token, authInfo?.id, listQuery]);

  const handleOpenBookmark = useCallback(
    (item: BookmarkedVN) => {
      navigation.navigate('Details', {
        vnId: item.id,
        vn: {
          id: item.id,
          title: item.title,
          alttitle: item.alttitle,
          released: item.released,
          length: item.length,
          length_minutes: item.length_minutes,
          rating: item.rating,
          developers: item.developers,
          image: item.image,
          description: null,
        },
      });
    },
    [navigation]
  );

  const handleOpenUserListEntry = useCallback(
    (item: UserListEntry) => {
      navigation.navigate('Details', {
        vn: item.vn || undefined,
        vnId: item.vn?.id || item.id,
      });
    },
    [navigation]
  );

  const renderBookmarkItem = useCallback(
    ({ item }: { item: BookmarkedVN }) => (
      <BookmarkRow
        item={item}
        onPress={handleOpenBookmark}
        onRemove={removeBookmark}
      />
    ),
    [handleOpenBookmark, removeBookmark]
  );

  const renderUserListItem = useCallback(
    ({ item }: { item: UserListEntry }) => (
      <UserListRow item={item} onPress={handleOpenUserListEntry} />
    ),
    [handleOpenUserListEntry]
  );

  const loading = authLoading && !authInfo && !authError;
  const error = loginError || authError;

  const summaryStats = useMemo(() => {
    const votedEntries = userList.filter(
      (e) => e.vote !== null && e.vote !== undefined
    );
    const avgScore =
      votedEntries.length > 0
        ? votedEntries.reduce((acc, e) => acc + (e.vote || 0), 0) /
          votedEntries.length /
          10
        : null;
    const votedLabelCount = labels.find((l) => l.id === 7)?.count;
    const finishedCount = labels.find((l) => l.id === 2)?.count;
    const loggedTime = formatMinutes(userInfo?.lengthvotes_sum);

    return {
      avgScore: avgScore !== null ? avgScore.toFixed(1) : '—',
      votedCount:
        votedLabelCount !== undefined ? votedLabelCount : votedEntries.length,
      finishedCount: finishedCount ?? '—',
      loggedTime: loggedTime || '—',
    };
  }, [userList, labels, userInfo]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Signed-out Onboarding + Offline Bookmarks + Preferences View
  if (!token) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.loginScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.screenHeaderTitle}>Profile</Text>

            <TokenLoginCard
              tokenInput={tokenInput}
              onChangeToken={setTokenInput}
              submitting={submittingLogin}
              error={error}
              onSubmit={handleLogin}
            />

            {/* Offline Saved Bookmarks */}
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Bookmark color={colors.primary} size={15} />
                <Text style={[styles.sectionHeading, { marginBottom: 0 }]}>
                  Saved Bookmarks
                  {bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
                </Text>
              </View>
              {bookmarks.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    hapticWarning();
                    clearBookmarks();
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear all bookmarks"
                >
                  <Text style={styles.clearLink}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            {bookmarks.length === 0 ? (
              <View style={styles.emptyBookmarksCard}>
                <Bookmark color={colors.textSubtle} size={22} />
                <Text style={styles.emptyBookmarksText}>
                  Tap the bookmark icon on any visual novel to save it locally —
                  no VNDB account required.
                </Text>
              </View>
            ) : (
              <View style={styles.bookmarksListBlock}>
                {bookmarks.map((item) => (
                  <BookmarkRow
                    key={item.id}
                    item={item}
                    onPress={handleOpenBookmark}
                    onRemove={removeBookmark}
                  />
                ))}
              </View>
            )}

            <Text style={styles.sectionHeading}>App Preferences</Text>
            <PreferencesCard />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Saved token exists, but account fetch failed transiently (e.g. offline) — keep token & offer retry!
  if (!authInfo && authError) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContainer}>
          <AlertCircle color={colors.warning} size={36} />
          <Text style={styles.emptyTitle}>Could not connect to VNDB</Text>
          <Text style={styles.emptyText} selectable>
            {authError}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={refreshProfile}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Retry loading VNDB profile"
          >
            <RefreshCw color={colors.text} size={15} />
            <Text style={styles.retryButtonText}>Retry Connection</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <LogOut color={colors.error} size={14} />
            <Text style={[styles.secondaryActionText, { color: colors.error }]}>
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Authenticated Dashboard
  const initials = (authInfo?.username || 'VN').slice(0, 2).toUpperCase();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* User Header */}
      <View style={styles.header}>
        <View style={styles.userIdentity}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1} selectable>
              {authInfo?.username || 'VNDB User'}
            </Text>
            <View style={styles.permRow}>
              <Text style={styles.userIdText} selectable>
                {authInfo?.id}
              </Text>
              {(authInfo?.permissions || []).map((perm) => (
                <View key={perm} style={styles.permPill}>
                  <Text style={styles.permText}>{perm}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setPrefsModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Open app preferences"
          >
            <Settings color={colors.textSecondary} size={19} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, styles.logoutBtn]}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Sign out of VNDB"
          >
            <LogOut color={colors.error} size={18} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats Summary Strip */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <BookOpen color={colors.success} size={14} />
          <Text style={styles.statValue}>{summaryStats.finishedCount}</Text>
          <Text style={styles.statLabel}>Finished</Text>
        </View>
        <View style={styles.statCard}>
          <Star color={colors.gold} size={14} />
          <Text style={styles.statValue}>{summaryStats.votedCount}</Text>
          <Text style={styles.statLabel}>Voted</Text>
        </View>
        <View style={styles.statCard}>
          <SlidersHorizontal color={colors.secondary} size={14} />
          <Text style={styles.statValue}>{summaryStats.avgScore}</Text>
          <Text style={styles.statLabel}>Avg Score</Text>
        </View>
        <View style={styles.statCard}>
          <Clock color={colors.accent} size={14} />
          <Text style={styles.statValue} numberOfLines={1}>
            {summaryStats.loggedTime}
          </Text>
          <Text style={styles.statLabel}>Playtime</Text>
        </View>
      </View>

      {/* View Switcher: VNDB List vs Offline Bookmarks */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeView === 'list' && styles.segmentBtnActive,
          ]}
          onPress={() => {
            if (activeView !== 'list') {
              hapticSelection();
              setActiveView('list');
            }
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeView === 'list' }}
          accessibilityLabel="VNDB List"
        >
          <BookOpen
            color={activeView === 'list' ? '#FFF' : colors.textMuted}
            size={14}
          />
          <Text
            style={[
              styles.segmentText,
              activeView === 'list' && styles.segmentTextActive,
            ]}
          >
            VNDB List
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            activeView === 'bookmarks' && styles.segmentBtnActive,
          ]}
          onPress={() => {
            if (activeView !== 'bookmarks') {
              hapticSelection();
              setActiveView('bookmarks');
            }
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeView === 'bookmarks' }}
          accessibilityLabel={`Bookmarks, ${bookmarks.length} saved`}
        >
          <Bookmark
            color={activeView === 'bookmarks' ? '#FFF' : colors.textMuted}
            size={14}
          />
          <Text
            style={[
              styles.segmentText,
              activeView === 'bookmarks' && styles.segmentTextActive,
            ]}
          >
            Bookmarks{bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {activeView === 'bookmarks' ? (
        bookmarks.length === 0 ? (
          <View style={styles.centerContainer}>
            <Bookmark color={colors.textSubtle} size={34} />
            <Text style={styles.emptyTitle}>No bookmarks yet</Text>
            <Text style={styles.emptyText}>
              Tap the bookmark icon on any visual novel to save it locally for
              quick offline access.
            </Text>
          </View>
        ) : (
          <FlatList
            data={bookmarks}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.bookmarksListHeader}>
                <Text style={styles.bookmarksCountMeta}>
                  {bookmarks.length} saved locally on this device
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    hapticWarning();
                    clearBookmarks();
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear all bookmarks"
                >
                  <Text style={styles.clearLink}>Clear All</Text>
                </TouchableOpacity>
              </View>
            }
            renderItem={renderBookmarkItem}
          />
        )
      ) : (
        <>
          {/* Quick Search + Label Filters + Sort Strip */}
          <View style={styles.filtersBlock}>
            <View style={styles.listSearchWrap}>
              <Search color={colors.textMuted} size={15} />
              <TextInput
                style={styles.listSearchInput}
                placeholder="Quick-filter loaded list by title or notes..."
                placeholderTextColor={colors.textSubtle}
                value={listSearch}
                onChangeText={setListSearch}
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {listSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    hapticSelection();
                    setListSearch('');
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear list filter"
                >
                  <X color={colors.textMuted} size={15} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.labelScroll}
            >
              <TouchableOpacity
                style={[
                  styles.labelChip,
                  selectedLabelId === null && styles.labelChipActive,
                ]}
                onPress={() => {
                  if (selectedLabelId !== null) {
                    hapticSelection();
                    setSelectedLabelId(null);
                  }
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedLabelId === null }}
              >
                <Text
                  style={[
                    styles.labelChipText,
                    selectedLabelId === null && styles.labelChipTextActive,
                  ]}
                >
                  All
                </Text>
              </TouchableOpacity>

              {labels.map((lbl) => {
                const active = selectedLabelId === lbl.id;
                const dotColor = LABEL_COLOR_MAP[lbl.id] || colors.primary;
                return (
                  <TouchableOpacity
                    key={lbl.id}
                    style={[styles.labelChip, active && styles.labelChipActive]}
                    onPress={() => {
                      hapticSelection();
                      setSelectedLabelId(active ? null : lbl.id);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <View
                      style={[styles.labelDot, { backgroundColor: dotColor }]}
                    />
                    <Text
                      style={[
                        styles.labelChipText,
                        active && styles.labelChipTextActive,
                      ]}
                    >
                      {lbl.label}
                      {lbl.count !== undefined ? ` (${lbl.count})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Sort Strip */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sortScroll}
            >
              <Text style={styles.sortPrefix}>Sort:</Text>
              {LIST_SORTS.map((opt) => {
                const active = listSort === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.sortPill, active && styles.sortPillActive]}
                    onPress={() => {
                      if (listSort !== opt.id) {
                        hapticSelection();
                        setListSort(opt.id);
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.sortPillText,
                        active && styles.sortPillTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Personal VN List */}
          {loadingList ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : listError && userList.length === 0 ? (
            <View style={styles.centerContainer}>
              <AlertCircle color={colors.error} size={34} />
              <Text style={styles.emptyTitle}>Could not load list</Text>
              <Text style={styles.emptyText} selectable>
                {listError}
              </Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => listQuery.refetch()}
              >
                <RefreshCw color={colors.text} size={15} />
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : userList.length === 0 ? (
            <View style={styles.centerContainer}>
              <BookOpen color={colors.textSubtle} size={34} />
              <Text style={styles.emptyTitle}>No entries here</Text>
              <Text style={styles.emptyText}>
                {selectedLabelId !== null
                  ? 'No visual novels with this label yet.'
                  : 'Add visual novels from any details page to build your list.'}
              </Text>
            </View>
          ) : filteredUserList.length === 0 ? (
            <View style={styles.centerContainer}>
              <Search color={colors.textSubtle} size={32} />
              <Text style={styles.emptyTitle}>No matching titles</Text>
              <Text style={styles.emptyText}>
                No matches for “{listSearch.trim()}” in {userList.length} loaded{' '}
                {userList.length === 1 ? 'entry' : 'entries'}.
              </Text>
              <View style={styles.emptyActionsRow}>
                <TouchableOpacity
                  style={styles.filterActionBtn}
                  onPress={() => setListSearch('')}
                >
                  <Text style={styles.filterActionText}>Clear Filter</Text>
                </TouchableOpacity>
                {listQuery.hasNextPage && (
                  <TouchableOpacity
                    style={[
                      styles.filterActionBtn,
                      styles.filterActionBtnPrimary,
                    ]}
                    onPress={handleLoadMore}
                    disabled={loadingMore}
                  >
                    <Text style={styles.filterActionTextPrimary}>
                      {loadingMore ? 'Loading...' : 'Load More Entries'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : (
            <FlatList
              data={filteredUserList}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContainer}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              onEndReached={trimmedListSearch ? undefined : handleLoadMore}
              onEndReachedThreshold={0.45}
              initialNumToRender={10}
              maxToRenderPerBatch={12}
              windowSize={7}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                />
              }
              ListHeaderComponent={
                !trimmedListSearch ? (
                  <ScoreDistributionBar entries={userList} />
                ) : null
              }
              ListFooterComponent={
                loadingMore ? (
                  <View
                    style={{
                      paddingVertical: spacing.md,
                      alignItems: 'center',
                    }}
                  >
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                ) : loadMoreError ? (
                  <View
                    style={{
                      paddingVertical: spacing.md,
                      alignItems: 'center',
                      gap: spacing.xs,
                    }}
                  >
                    <Text style={styles.emptyText}>{loadMoreError}</Text>
                    <TouchableOpacity
                      style={styles.secondaryActionBtn}
                      onPress={() => listQuery.fetchNextPage()}
                    >
                      <RefreshCw color={colors.primary} size={13} />
                      <Text style={styles.secondaryActionText}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                ) : trimmedListSearch && listQuery.hasNextPage ? (
                  <View style={styles.filteredFooter}>
                    <Text style={styles.filteredFooterText}>
                      Showing {filteredUserList.length} of {userList.length}{' '}
                      loaded entries
                    </Text>
                    <TouchableOpacity
                      style={styles.filterActionBtn}
                      onPress={handleLoadMore}
                    >
                      <Text style={styles.filterActionText}>Load More</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ height: spacing.lg }} />
                )
              }
              renderItem={renderUserListItem}
            />
          )}
        </>
      )}

      {/* Modular Preferences Modal */}
      <PreferencesModal
        visible={prefsModalVisible}
        bottomInset={insets.bottom}
        onClose={() => setPrefsModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  screenHeaderTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  loginScroll: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sectionHeading: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
  retryButton: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: borderRadius.md,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.sm,
  },
  secondaryActionText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  userIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: colors.primary,
    fontSize: 17,
    fontWeight: '900',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  userIdText: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  permPill: {
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: borderRadius.xs,
  },
  permText: {
    color: colors.secondary,
    fontSize: 10,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtn: {
    backgroundColor: colors.errorMuted,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 3,
  },
  statValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  filtersBlock: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  labelScroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  labelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.round,
  },
  labelChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  labelDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  labelChipText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  labelChipTextActive: {
    color: '#FFF',
  },
  sortScroll: {
    paddingHorizontal: spacing.md,
    gap: 6,
    alignItems: 'center',
  },
  sortPrefix: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginRight: 2,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
  },
  sortPillActive: {
    backgroundColor: colors.surfaceLight,
  },
  sortPillText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  sortPillTextActive: {
    color: colors.secondary,
    fontWeight: '700',
  },
  listContainer: {
    padding: spacing.md,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  clearLink: {
    color: colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyBookmarksCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  emptyBookmarksText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  bookmarksListBlock: {
    marginBottom: spacing.lg,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: borderRadius.md,
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#FFF',
  },
  bookmarksListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
  },
  bookmarksCountMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  listSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm + 4,
    height: 38,
  },
  listSearchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  filterActionBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.round,
  },
  filterActionBtnPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterActionText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterActionTextPrimary: {
    color: '#FFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  filteredFooter: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  filteredFooterText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
