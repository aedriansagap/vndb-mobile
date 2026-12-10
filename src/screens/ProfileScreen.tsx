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
  Linking,
  Switch,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Key,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Star,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react-native';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { UserListEntry, fetchUserList } from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { SafeImage } from '../components/SafeImage';
import { ScaleButton } from '../components/animations/ScaleButton';
import { SpoilerLevel, usePreferences } from '../context/PreferencesContext';
import { useAuth } from '../context/AuthContext';
import { BookmarkedVN, useBookmarks } from '../context/BookmarksContext';
import { hapticSelection, hapticWarning } from '../utils/haptics';
import {
  formatMinutes,
  formatRatingShort,
  formatReleaseYear,
} from '../utils/vndbFormatters';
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

const LABEL_COLOR_MAP: Record<number, string> = {
  1: colors.info,
  2: colors.success,
  3: colors.warning,
  4: colors.error,
  5: colors.accent,
  6: colors.textMuted,
  7: colors.gold,
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const {
    blurNsfw,
    setBlurNsfw,
    defaultSpoilerLevel,
    setDefaultSpoilerLevel,
    recentSearches,
    clearRecentSearches,
  } = usePreferences();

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
  const [showToken, setShowToken] = useState(false);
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

  const renderBookmarkCard = useCallback(
    (item: BookmarkedVN) => {
      const rating = formatRatingShort(item.rating);
      const year = formatReleaseYear(item.released);
      const dev = item.developers?.[0]?.name;
      return (
        <View key={item.id} style={styles.bookmarkRow}>
          <ScaleButton
            style={styles.bookmarkCardMain}
            activeScale={0.98}
            onPress={() =>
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
              })
            }
            accessibilityLabel={`Open bookmarked visual novel ${item.title}`}
          >
            <SafeImage
              uri={item.image?.thumbnail || item.image?.url}
              sexual={item.image?.sexual}
              violence={item.image?.violence}
              style={styles.bookmarkImage}
              compactBadge
            />
            <View style={styles.bookmarkBody}>
              <Text style={styles.listTitle} numberOfLines={2}>
                {item.title}
              </Text>
              {(dev || year) && (
                <Text style={styles.bookmarkSub} numberOfLines={1}>
                  {[dev, year].filter(Boolean).join(' · ')}
                </Text>
              )}
              <View style={styles.itemScoreRow}>
                {rating ? (
                  <View style={styles.globalScorePill}>
                    <Star color={colors.gold} fill={colors.gold} size={11} />
                    <Text style={styles.globalScoreText}>{rating}</Text>
                  </View>
                ) : null}
                <Text style={styles.bookmarkIdText}>{item.id}</Text>
              </View>
            </View>
          </ScaleButton>
          <TouchableOpacity
            style={styles.bookmarkRemoveBtn}
            onPress={() => {
              hapticSelection();
              removeBookmark(item.id);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.title} from bookmarks`}
          >
            <Trash2 color={colors.textMuted} size={16} />
          </TouchableOpacity>
        </View>
      );
    },
    [navigation, removeBookmark]
  );

  const renderBookmarkItem = useCallback(
    ({ item }: { item: BookmarkedVN }) => renderBookmarkCard(item),
    [renderBookmarkCard]
  );

  const renderUserListItem = useCallback(
    ({ item }: { item: UserListEntry }) => {
      const vn = item.vn;
      const visibleLabels = (item.labels || []).filter((l) => l.id !== 7);
      const globalRating = formatRatingShort(vn?.rating);
      return (
        <ScaleButton
          style={styles.listItem}
          activeScale={0.98}
          onPress={() =>
            navigation.navigate('Details', {
              vn: vn || undefined,
              vnId: vn?.id || item.id,
            })
          }
          accessibilityLabel={`Open ${vn?.title || item.id}`}
        >
          <SafeImage
            uri={vn?.image?.thumbnail || vn?.image?.url}
            sexual={vn?.image?.sexual}
            violence={vn?.image?.violence}
            style={styles.listImage}
            compactBadge
          />
          <View style={styles.listContent}>
            <Text style={styles.listTitle} numberOfLines={2}>
              {vn?.title || item.id}
            </Text>

            {/* Status Labels */}
            {visibleLabels.length > 0 && (
              <View style={styles.itemLabelsRow}>
                {visibleLabels.slice(0, 3).map((l) => (
                  <View
                    key={l.id}
                    style={[
                      styles.itemLabelBadge,
                      {
                        borderColor:
                          LABEL_COLOR_MAP[l.id] || colors.primaryBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.itemLabelText,
                        {
                          color: LABEL_COLOR_MAP[l.id] || colors.primary,
                        },
                      ]}
                    >
                      {l.label}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Scores */}
            <View style={styles.itemScoreRow}>
              {item.vote ? (
                <View style={styles.myVotePill}>
                  <Text style={styles.myVoteText}>
                    My Score {(item.vote / 10).toFixed(1)}
                  </Text>
                </View>
              ) : null}
              {globalRating ? (
                <View style={styles.globalScorePill}>
                  <Star color={colors.gold} fill={colors.gold} size={11} />
                  <Text style={styles.globalScoreText}>{globalRating}</Text>
                </View>
              ) : null}
            </View>

            {/* Notes Preview */}
            {item.notes ? (
              <View style={styles.notePreviewRow}>
                <StickyNote color={colors.textMuted} size={11} />
                <Text style={styles.notePreviewText} numberOfLines={1}>
                  {item.notes}
                </Text>
              </View>
            ) : null}
          </View>
        </ScaleButton>
      );
    },
    [navigation]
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

  const renderPreferencesContent = () => (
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

      {recentSearches.length > 0 && (
        <TouchableOpacity
          style={styles.clearHistoryBtn}
          onPress={() => {
            hapticWarning();
            clearRecentSearches();
          }}
          accessibilityRole="button"
          accessibilityLabel="Clear recent searches"
        >
          <Trash2 color={colors.textMuted} size={14} />
          <Text style={styles.clearHistoryText}>
            Clear Recent Searches ({recentSearches.length})
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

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

            <View style={styles.loginCard}>
              <View style={styles.keyIconCircle}>
                <Key color={colors.primary} size={28} />
              </View>
              <Text style={styles.loginTitle}>Connect Your VNDB Account</Text>
              <Text style={styles.loginSubtitle}>
                Sign in with a VNDB Personal Access Token to view your personal
                visual novel lists, rate titles, update statuses, and save
                notes.
              </Text>

              <TouchableOpacity
                style={styles.getTokenLink}
                onPress={() =>
                  Linking.openURL('https://vndb.org/u/tokens').catch(() => {})
                }
              >
                <ExternalLink color={colors.secondary} size={14} />
                <Text style={styles.getTokenLinkText}>
                  Generate Token at vndb.org/u/tokens
                </Text>
              </TouchableOpacity>

              <View style={styles.tokenInputWrap}>
                <TextInput
                  style={styles.tokenInput}
                  placeholder="Paste API token (xxxx-xxxxx-...)"
                  placeholderTextColor={colors.textMuted}
                  value={tokenInput}
                  onChangeText={setTokenInput}
                  secureTextEntry={!showToken}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  onPress={() => setShowToken((p) => !p)}
                  style={styles.eyeBtn}
                  accessibilityRole="button"
                  accessibilityLabel={showToken ? 'Hide token' : 'Show token'}
                >
                  {showToken ? (
                    <EyeOff color={colors.textMuted} size={18} />
                  ) : (
                    <Eye color={colors.textMuted} size={18} />
                  )}
                </TouchableOpacity>
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity
                style={[styles.loginButton, submittingLogin && { opacity: 0.65 }]}
                onPress={handleLogin}
                disabled={submittingLogin}
                activeOpacity={0.85}
              >
                {submittingLogin ? (
                  <ActivityIndicator size="small" color={colors.text} />
                ) : (
                  <Text style={styles.loginButtonText}>Sign In with Token</Text>
                )}
              </TouchableOpacity>

              <Text style={styles.tokenTip}>
                Tip: Enable both listread and listwrite permissions to manage
                your list from the app.
              </Text>
            </View>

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
                {bookmarks.map(renderBookmarkCard)}
              </View>
            )}

            <Text style={styles.sectionHeading}>App Preferences</Text>
            {renderPreferencesContent()}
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
            style={styles.loginButton}
            onPress={refreshProfile}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Retry loading VNDB profile"
          >
            <RefreshCw color={colors.text} size={15} />
            <Text style={styles.loginButtonText}>Retry Connection</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.clearHistoryBtn}
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <LogOut color={colors.error} size={14} />
            <Text style={[styles.clearHistoryText, { color: colors.error }]}>
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Authenticated Dashboard
  const initials = (authInfo?.username || 'VN')
    .slice(0, 2)
    .toUpperCase();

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
                style={styles.loginButton}
                onPress={() => listQuery.refetch()}
              >
                <RefreshCw color={colors.text} size={15} />
                <Text style={styles.loginButtonText}>Retry</Text>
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
                    style={[styles.filterActionBtn, styles.filterActionBtnPrimary]}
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
              ListFooterComponent={
                loadingMore ? (
                  <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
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
                      style={styles.clearHistoryBtn}
                      onPress={() => listQuery.fetchNextPage()}
                    >
                      <RefreshCw color={colors.primary} size={13} />
                      <Text style={styles.clearHistoryText}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                ) : trimmedListSearch && listQuery.hasNextPage ? (
                  <View style={styles.filteredFooter}>
                    <Text style={styles.filteredFooterText}>
                      Showing {filteredUserList.length} of {userList.length} loaded
                      entries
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

      {/* Preferences Modal */}
      <Modal
        visible={prefsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPrefsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPrefsModalVisible(false)}
          />
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.sm },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Preferences</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setPrefsModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close preferences"
              >
                <X color={colors.text} size={20} />
              </TouchableOpacity>
            </View>
            <View style={{ padding: spacing.md }}>
              {renderPreferencesContent()}
            </View>
          </View>
        </View>
      </Modal>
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
  loginCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  keyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  loginTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  loginSubtitle: {
    fontSize: 13.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  getTokenLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.secondaryMuted,
    borderWidth: 1,
    borderColor: colors.secondaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.round,
    marginBottom: spacing.md,
  },
  getTokenLinkText: {
    color: colors.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  tokenInputWrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  tokenInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14.5,
    height: 48,
  },
  eyeBtn: {
    padding: 4,
  },
  loginButton: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: borderRadius.md,
  },
  loginButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800',
  },
  tokenTip: {
    color: colors.textSubtle,
    fontSize: 12,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 17,
  },
  sectionHeading: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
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
  clearHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  clearHistoryText: {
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
  listItem: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm + 2,
    overflow: 'hidden',
  },
  listImage: {
    width: 82,
    height: 114,
  },
  listContent: {
    flex: 1,
    padding: spacing.sm + 4,
    justifyContent: 'center',
  },
  listTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
    marginBottom: 5,
  },
  itemLabelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 6,
  },
  itemLabelBadge: {
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: borderRadius.xs,
  },
  itemLabelText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  itemScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  myVotePill: {
    backgroundColor: colors.secondaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: borderRadius.sm,
  },
  myVoteText: {
    color: colors.secondary,
    fontSize: 11.5,
    fontWeight: '800',
  },
  globalScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  globalScoreText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  notePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  notePreviewText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 11.5,
    fontStyle: 'italic',
  },
  errorText: {
    color: colors.error,
    fontSize: 13,
    marginBottom: spacing.md,
    textAlign: 'center',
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
  bookmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm + 2,
    overflow: 'hidden',
  },
  bookmarkCardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookmarkImage: {
    width: 68,
    height: 96,
  },
  bookmarkBody: {
    flex: 1,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
  },
  bookmarkSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: 6,
  },
  bookmarkIdText: {
    color: colors.textSubtle,
    fontSize: 11,
    fontFamily: 'monospace',
  },
  bookmarkRemoveBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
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
