import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  RefreshCw,
  Share2,
  Star,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Character,
  ExtLink,
  Release,
  VN,
  VNDetail,
  deleteUserListEntry,
  fetchSimilarVNs,
  fetchUserListEntry,
  fetchVNCharacters,
  fetchVNDetails,
  fetchVNQuotes,
  fetchVNReleases,
  updateUserList,
} from '../api/vndb';
import { queryKeys } from '../query/queryClient';
import { RootStackParamList } from '../navigation/types';
import { FadeInView } from '../components/animations/FadeInView';
import { SafeImage } from '../components/SafeImage';
import { VndbLinkTarget } from '../components/VndbText';
import { LightboxModal } from '../components/LightboxModal';
import { SkeletonBox } from '../components/SkeletonLoader';
import { OverviewTab } from '../components/details/OverviewTab';
import {
  CharactersTab,
  VoiceActorInfo,
} from '../components/details/CharactersTab';
import { ReleasesTab } from '../components/details/ReleasesTab';
import { TagsTab } from '../components/details/TagsTab';
import { StaffTab } from '../components/details/StaffTab';
import { RelatedTab } from '../components/details/RelatedTab';
import { usePreferences } from '../context/PreferencesContext';
import { useAuth } from '../context/AuthContext';
import { useBookmarks } from '../context/BookmarksContext';
import {
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from '../utils/haptics';
import {
  formatCompactNumber,
  formatDevStatus,
  formatLanguage,
  formatLengthSummary,
  formatRating,
  formatReleaseDate,
} from '../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../theme/colors';

type DetailsScreenProps = NativeStackScreenProps<RootStackParamList, 'Details'>;

type DetailTab =
  | 'Overview'
  | 'Characters'
  | 'Releases'
  | 'Tags'
  | 'Staff'
  | 'Related';

export const DetailsScreen: React.FC<DetailsScreenProps> = ({
  route,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { defaultSpoilerLevel, blurNsfw } = usePreferences();
  const {
    token: authToken,
    authInfo,
    labels: accountLabels,
    canWriteList,
    bumpListRevision,
    refreshLabels,
  } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const initialVn = route.params.vn;
  const vnId = route.params.vnId || initialVn?.id || '';
  const bookmarked = vnId ? isBookmarked(vnId) : false;

  const customLabels = useMemo(
    () => accountLabels.filter((l) => l.id > 7),
    [accountLabels]
  );

  const [activeTab, setActiveTab] = useState<DetailTab>('Overview');

  // Screenshot Lightbox
  const [lightboxVisible, setLightboxVisible] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // User list management
  const [inUserList, setInUserList] = useState(false);
  const [userVote, setUserVote] = useState<number | null>(null);
  const [userLabels, setUserLabels] = useState<number[]>([]);
  const [userNotes, setUserNotes] = useState('');
  const [savedNotes, setSavedNotes] = useState('');
  const [isUpdatingList, setIsUpdatingList] = useState(false);
  const [listFeedback, setListFeedback] = useState<string | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bookmarkToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (bookmarkToastTimerRef.current) {
        clearTimeout(bookmarkToastTimerRef.current);
      }
    };
  }, []);

  // Reset UI-only state when vnId changes
  useEffect(() => {
    setActiveTab('Overview');
    setInUserList(false);
    setUserVote(null);
    setUserLabels([]);
    setUserNotes('');
    setSavedNotes('');
  }, [vnId]);

  // 1. Core VN detail query (cached per vnId)
  const detailQuery = useQuery({
    queryKey: queryKeys.vnDetail(vnId),
    enabled: Boolean(vnId),
    queryFn: ({ signal }) => fetchVNDetails(vnId, signal),
  });

  // 2. Community quotes (lightweight, cached)
  const quotesQuery = useQuery({
    queryKey: queryKeys.vnQuotes(vnId),
    enabled: Boolean(vnId),
    queryFn: ({ signal }) => fetchVNQuotes(vnId, signal),
  });

  // 3. Characters — lazy-loaded when user visits Cast tab
  const charsQuery = useInfiniteQuery({
    queryKey: queryKeys.vnCharacters(vnId),
    enabled: Boolean(vnId) && activeTab === 'Characters',
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchVNCharacters(vnId, pageParam, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  // 4. Releases — lazy-loaded with full pagination when user visits Releases tab
  const releasesQuery = useInfiniteQuery({
    queryKey: queryKeys.vnReleases(vnId),
    enabled: Boolean(vnId) && activeTab === 'Releases',
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      fetchVNReleases(vnId, pageParam, signal),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.more ? lastPageParam + 1 : undefined,
  });

  // 5. User list entry for this VN (reactive to AuthContext)
  const userEntryQuery = useQuery({
    queryKey: queryKeys.userListEntry(authInfo?.id || '', vnId),
    enabled: Boolean(vnId && authToken && authInfo?.id),
    queryFn: ({ signal }) =>
      fetchUserListEntry(authToken!, authInfo!.id, vnId, signal),
  });

  useEffect(() => {
    if (!authToken || !authInfo?.id) {
      setInUserList(false);
      setUserVote(null);
      setUserLabels([]);
      setUserNotes('');
      setSavedNotes('');
      return;
    }
    if (!userEntryQuery.data) return;

    const entry = userEntryQuery.data.results?.[0];
    if (entry) {
      setInUserList(true);
      setUserVote(entry.vote ?? null);
      setUserLabels(entry.labels ? entry.labels.map((l) => l.id) : []);
      setUserNotes(entry.notes || '');
      setSavedNotes(entry.notes || '');
    } else {
      setInUserList(false);
      setUserVote(null);
      setUserLabels([]);
      setUserNotes('');
      setSavedNotes('');
    }
  }, [authToken, authInfo?.id, userEntryQuery.data]);

  const detail: VNDetail | null =
    detailQuery.data ?? (initialVn ? { ...initialVn } : null);
  const loadingDetail = detailQuery.isPending;
  const detailError = detailQuery.isError
    ? detailQuery.error instanceof Error
      ? detailQuery.error.message
      : 'Failed to load visual novel details'
    : null;

  const topContentTagIds = useMemo(() => {
    const tags = detail?.tags ?? [];
    return [...tags]
      .filter(
        (t) =>
          t.spoiler === 0 &&
          !t.lie &&
          t.category === 'cont' &&
          t.rating >= 2.0
      )
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 2)
      .map((t) => t.id);
  }, [detail?.tags]);

  const similarTagKey = topContentTagIds.join(',');
  const similarQuery = useQuery({
    queryKey: queryKeys.similarVNs(vnId, similarTagKey),
    enabled: Boolean(vnId && topContentTagIds.length > 0),
    queryFn: ({ signal }) =>
      fetchSimilarVNs(vnId, topContentTagIds, 10, signal),
    staleTime: 15 * 60 * 1000,
  });
  const similarVNs: VN[] = similarQuery.data ?? [];

  const quotes = quotesQuery.data?.results ?? [];

  const characters = useMemo(() => {
    const seen = new Set<string>();
    const list: Character[] = [];
    for (const page of charsQuery.data?.pages ?? []) {
      for (const c of page.results) {
        if (!seen.has(c.id)) {
          seen.add(c.id);
          list.push(c);
        }
      }
    }
    return list;
  }, [charsQuery.data]);

  const releases = useMemo(() => {
    const seen = new Set<string>();
    const list: Release[] = [];
    for (const page of releasesQuery.data?.pages ?? []) {
      for (const r of page.results) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          list.push(r);
        }
      }
    }
    return list;
  }, [releasesQuery.data]);

  const loadingChars = charsQuery.isPending && characters.length === 0;
  const hasMoreChars = Boolean(charsQuery.hasNextPage);
  const loadingMoreChars = charsQuery.isFetchingNextPage;
  const charsError =
    charsQuery.isError && characters.length === 0
      ? charsQuery.error instanceof Error
        ? charsQuery.error.message
        : 'Failed to load characters'
      : null;

  const loadingReleases = releasesQuery.isPending && releases.length === 0;
  const hasMoreReleases = Boolean(releasesQuery.hasNextPage);
  const loadingMoreReleases = releasesQuery.isFetchingNextPage;
  const releasesError =
    releasesQuery.isError && releases.length === 0
      ? releasesQuery.error instanceof Error
        ? releasesQuery.error.message
        : 'Failed to load releases'
      : null;

  const showTempFeedback = useCallback((msg: string) => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setListFeedback(msg);
    feedbackTimerRef.current = setTimeout(() => {
      setListFeedback(null);
      feedbackTimerRef.current = null;
    }, 2200);
  }, []);

  const showBookmarkToast = useCallback((msg: string) => {
    if (bookmarkToastTimerRef.current) {
      clearTimeout(bookmarkToastTimerRef.current);
    }
    setBookmarkToast(msg);
    bookmarkToastTimerRef.current = setTimeout(() => {
      setBookmarkToast(null);
      bookmarkToastTimerRef.current = null;
    }, 1800);
  }, []);

  const handleToggleBookmark = useCallback(() => {
    if (!detail) return;
    const added = toggleBookmark(detail);
    if (added) {
      hapticSuccess();
      showBookmarkToast('Saved to offline bookmarks');
    } else {
      hapticSelection();
      showBookmarkToast('Removed from bookmarks');
    }
  }, [detail, toggleBookmark, showBookmarkToast]);

  const handleOpenDeveloper = useCallback(
    (dev: { id: string; name: string }) => {
      hapticSelection();
      navigation.navigate('Main', {
        screen: 'SearchTab',
        params: {
          initialProducerId: dev.id,
          initialProducerName: dev.name,
        },
      });
    },
    [navigation]
  );

  const handleOpenPlatform = useCallback(
    (plat: string) => {
      hapticSelection();
      navigation.navigate('Main', {
        screen: 'SearchTab',
        params: { initialPlatform: plat },
      });
    },
    [navigation]
  );

  const handleOpenLanguage = useCallback(
    (lang: string) => {
      hapticSelection();
      navigation.navigate('Main', {
        screen: 'SearchTab',
        params: { initialLanguage: lang },
      });
    },
    [navigation]
  );

  const handleVndbLink = useCallback(
    (target: VndbLinkTarget) => {
      if (target.type === 'vn') {
        if (target.id !== vnId) navigation.push('Details', { vnId: target.id });
      } else if (target.type === 'staff') {
        navigation.push('StaffDetails', { staffId: target.id });
      } else {
        navigation.push('CharacterDetails', { characterId: target.id });
      }
    },
    [navigation, vnId]
  );

  const handleLoadMoreChars = () => {
    if (!loadingMoreChars && hasMoreChars) {
      charsQuery.fetchNextPage();
    }
  };

  const handleLoadMoreReleases = () => {
    if (!loadingMoreReleases && hasMoreReleases) {
      releasesQuery.fetchNextPage();
    }
  };

  const handleShare = () => {
    if (!vnId) return;
    hapticSelection();
    const url = `https://vndb.org/${vnId}`;
    Share.share({
      title: detail?.title || vnId,
      message: `${detail?.title || 'Visual Novel'} on VNDB: ${url}`,
      url,
    }).catch(() => {});
  };

  const handleOpenVndb = () => {
    if (!vnId) return;
    Linking.openURL(`https://vndb.org/${vnId}`).catch(() => {});
  };

  const invalidateUserListCaches = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['userList'] });
    if (authInfo?.id) {
      qc.invalidateQueries({
        queryKey: queryKeys.userListEntry(authInfo.id, vnId),
      });
    }
  }, [qc, authInfo?.id, vnId]);

  const handleUpdateList = async (
    vote?: number | null,
    labelToggle?: number
  ) => {
    if (!authToken || !vnId) return;
    // Avoid creating a blank VNDB entry when clearing a vote that is already null on an unlisted VN
    if (vote === null && !labelToggle && !inUserList && userVote === null) {
      return;
    }

    setIsUpdatingList(true);

    let newLabels = [...userLabels];
    const labels_set: number[] = [];
    const labels_unset: number[] = [];

    if (labelToggle) {
      if (newLabels.includes(labelToggle)) {
        labels_unset.push(labelToggle);
        newLabels = newLabels.filter((l) => l !== labelToggle);
      } else {
        labels_set.push(labelToggle);
        newLabels.push(labelToggle);
        if ([1, 2, 3, 4].includes(labelToggle)) {
          const exclusive = [1, 2, 3, 4].filter((l) => l !== labelToggle);
          exclusive.forEach((l) => {
            if (newLabels.includes(l)) {
              labels_unset.push(l);
              newLabels = newLabels.filter((nl) => nl !== l);
            }
          });
        }
      }
    }

    const targetVote = vote !== undefined ? vote : userVote;

    try {
      await updateUserList(authToken, vnId, {
        ...(vote !== undefined ? { vote: targetVote } : {}),
        ...(labels_set.length > 0 ? { labels_set } : {}),
        ...(labels_unset.length > 0 ? { labels_unset } : {}),
      });
      setInUserList(true);
      setUserVote(targetVote);
      setUserLabels(newLabels);
      bumpListRevision();
      refreshLabels();
      invalidateUserListCaches();
      hapticSuccess();
      showTempFeedback('List updated');
    } catch {
      hapticWarning();
      showTempFeedback('Update failed — check listwrite permission');
    } finally {
      setIsUpdatingList(false);
    }
  };

  const handleAdjustScore = (delta: number) => {
    if (userVote === null || isUpdatingList || !canWriteList) return;
    const next = Math.max(10, Math.min(100, userVote + delta));
    if (next === userVote) return;
    hapticSelection();
    handleUpdateList(next, undefined);
  };

  const handleSaveNotes = async () => {
    if (!authToken || !vnId) return;
    setIsUpdatingList(true);
    try {
      const cleaned = userNotes.trim();
      await updateUserList(authToken, vnId, { notes: cleaned || null });
      setInUserList(true);
      setSavedNotes(cleaned);
      bumpListRevision();
      invalidateUserListCaches();
      hapticSuccess();
      showTempFeedback('Notes saved');
    } catch {
      hapticWarning();
      showTempFeedback('Failed to save notes');
    } finally {
      setIsUpdatingList(false);
    }
  };

  const performDeleteFromList = async () => {
    if (!authToken || !vnId) return;
    setIsUpdatingList(true);
    try {
      await deleteUserListEntry(authToken, vnId);
      setInUserList(false);
      setUserVote(null);
      setUserLabels([]);
      setUserNotes('');
      setSavedNotes('');
      bumpListRevision();
      refreshLabels();
      invalidateUserListCaches();
      hapticWarning();
      showTempFeedback('Removed from list');
    } catch {
      hapticWarning();
      showTempFeedback('Failed to remove entry');
    } finally {
      setIsUpdatingList(false);
    }
  };

  const handleDeleteFromList = () => {
    if (!authToken || !vnId) return;
    const message = `Remove "${detail?.title || 'this VN'}" from your VNDB list?`;
    if (Platform.OS === 'web') {
      const confirmed =
        typeof globalThis.confirm === 'function'
          ? globalThis.confirm(message)
          : true;
      if (confirmed) {
        performDeleteFromList();
      }
      return;
    }

    Alert.alert('Remove from List', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: performDeleteFromList,
      },
    ]);
  };

  // Map Character ID -> Voice Actor(s) from VN's `va` field
  const vaByCharId = useMemo(() => {
    const map: Record<string, VoiceActorInfo[]> = {};
    (detail?.va || []).forEach((entry) => {
      const cId = entry.character?.id;
      if (!cId || !entry.staff?.name) return;
      if (!map[cId]) map[cId] = [];
      if (!map[cId].some((x) => x.name === entry.staff.name)) {
        map[cId].push({
          id: entry.staff.id,
          name: entry.staff.name,
          original: entry.staff.original,
          note: entry.note,
        });
      }
    });
    return map;
  }, [detail?.va]);

  // Deduplicated External Links
  const cleanExtLinks = useMemo(() => {
    const seen = new Set<string>();
    const list: ExtLink[] = [];
    (detail?.extlinks || []).forEach((link) => {
      const key = `${link.label}-${link.url}`;
      if (!seen.has(key) && list.length < 12) {
        seen.add(key);
        list.push(link);
      }
    });
    return list;
  }, [detail?.extlinks]);

  const tabsMeta: { id: DetailTab; label: string; count?: number }[] = [
    { id: 'Overview', label: 'Overview' },
    {
      id: 'Characters',
      label: 'Cast',
      count: characters.length > 0 ? characters.length : undefined,
    },
    {
      id: 'Releases',
      label: 'Releases',
      count: releases.length > 0 ? releases.length : undefined,
    },
    {
      id: 'Tags',
      label: 'Tags',
      count:
        detail?.tags && detail.tags.length > 0 ? detail.tags.length : undefined,
    },
    {
      id: 'Staff',
      label: 'Staff',
      count:
        (detail?.staff?.length || 0) + (detail?.va?.length || 0) > 0
          ? detail?.staff?.length || detail?.va?.length
          : undefined,
    },
    {
      id: 'Related',
      label: 'Related',
      count:
        detail?.relations && detail.relations.length > 0
          ? detail.relations.length
          : undefined,
    },
  ];

  const devStatusInfo = formatDevStatus(detail?.devstatus);
  const lengthInfo = formatLengthSummary(detail?.length, detail?.length_minutes);
  const screenshots = detail?.screenshots || [];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: spacing.xxl + insets.bottom }}
      >
        {/* Atmospheric Backdrop */}
        <View style={styles.backdropContainer}>
          <SafeImage
            uri={detail?.image?.url}
            sexual={detail?.image?.sexual}
            violence={detail?.image?.violence}
            style={styles.backdropImage}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              'rgba(9, 9, 15, 0.35)',
              'rgba(9, 9, 15, 0.78)',
              colors.background,
            ]}
            locations={[0, 0.55, 1]}
            style={styles.backdropGradient}
          />

          {/* Floating Safe-Area Top Bar */}
          <View
            style={[
              styles.topBar,
              { paddingTop: Math.max(insets.top, spacing.md) + spacing.xs },
            ]}
          >
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft color={colors.text} size={22} />
            </TouchableOpacity>

            <View style={styles.topBarRight}>
              <TouchableOpacity
                style={[styles.circleBtn, bookmarked && styles.circleBtnActive]}
                onPress={handleToggleBookmark}
                disabled={!detail}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: bookmarked }}
                accessibilityLabel={
                  bookmarked
                    ? 'Remove visual novel from bookmarks'
                    : 'Save visual novel to bookmarks'
                }
              >
                <Bookmark
                  color={bookmarked ? colors.primary : colors.text}
                  fill={bookmarked ? colors.primary : 'transparent'}
                  size={19}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={handleShare}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Share visual novel"
              >
                <Share2 color={colors.text} size={19} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={handleOpenVndb}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Open visual novel on VNDB"
              >
                <ExternalLink color={colors.text} size={19} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {detailError && !detail ? (
          <View style={styles.errorCard}>
            <AlertCircle color={colors.error} size={32} />
            <Text style={styles.errorTitle}>Unable to load visual novel</Text>
            <Text style={styles.errorText} selectable>
              {detailError}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => detailQuery.refetch()}
              accessibilityRole="button"
              accessibilityLabel="Retry loading visual novel"
            >
              <RefreshCw color={colors.text} size={15} />
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Poster + Title Lockup */}
            <View style={styles.heroLockup}>
              <View style={styles.posterWrap}>
                <SafeImage
                  uri={detail?.image?.url}
                  sexual={detail?.image?.sexual}
                  violence={detail?.image?.violence}
                  style={styles.posterImg}
                  allowReveal
                  compactBadge
                  placeholderLabel="No Cover"
                />
              </View>

              <View style={styles.titleBlock}>
                {devStatusInfo && (
                  <View
                    style={[
                      styles.devStatusPill,
                      { borderColor: devStatusInfo.color },
                    ]}
                  >
                    <View
                      style={[
                        styles.devStatusDot,
                        { backgroundColor: devStatusInfo.color },
                      ]}
                    />
                    <Text
                      style={[
                        styles.devStatusText,
                        { color: devStatusInfo.color },
                      ]}
                    >
                      {devStatusInfo.label}
                    </Text>
                  </View>
                )}

                {detail ? (
                  <>
                    <Text style={styles.title} selectable>
                      {detail.title}
                    </Text>
                    {detail.alttitle ? (
                      <Text
                        style={styles.altTitle}
                        numberOfLines={2}
                        selectable
                      >
                        {detail.alttitle}
                      </Text>
                    ) : null}
                    {detail.developers && detail.developers.length > 0 ? (
                      <View style={styles.devLineRow}>
                        {detail.developers.map((dev, idx) => (
                          <React.Fragment key={dev.id}>
                            {idx > 0 && <Text style={styles.devLineSep}>·</Text>}
                            <TouchableOpacity
                              onPress={() => handleOpenDeveloper(dev)}
                              activeOpacity={0.75}
                              accessibilityRole="button"
                              accessibilityLabel={`Browse visual novels by ${dev.name}`}
                            >
                              <Text style={styles.devLine} numberOfLines={1}>
                                {dev.name}
                              </Text>
                            </TouchableOpacity>
                          </React.Fragment>
                        ))}
                      </View>
                    ) : null}
                  </>
                ) : (
                  <View style={{ gap: spacing.sm }}>
                    <SkeletonBox style={{ width: '90%', height: 24 }} />
                    <SkeletonBox style={{ width: '60%', height: 16 }} />
                  </View>
                )}
              </View>
            </View>

            {/* 4-Metric Quick Stats Strip */}
            <View style={styles.statsStrip}>
              <View style={styles.statBox}>
                <View style={styles.statValueRow}>
                  <Star color={colors.gold} fill={colors.gold} size={14} />
                  <Text style={styles.statValue}>
                    {formatRating(detail?.rating) || '—'}
                  </Text>
                </View>
                <Text style={styles.statLabel}>
                  {detail?.votecount
                    ? `${formatCompactNumber(detail.votecount)} votes`
                    : 'Rating'}
                </Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statBox}>
                <View style={styles.statValueRow}>
                  <Clock color={colors.secondary} size={13} />
                  <Text style={styles.statValue} numberOfLines={1}>
                    {detail ? lengthInfo.primary : '—'}
                  </Text>
                </View>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {lengthInfo.secondary || 'Length'}
                </Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statBox}>
                <View style={styles.statValueRow}>
                  <Calendar color={colors.primary} size={13} />
                  <Text style={styles.statValue} numberOfLines={1}>
                    {!detail
                      ? '—'
                      : detail.released
                      ? detail.released.slice(0, 4)
                      : 'TBA'}
                  </Text>
                </View>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {detail ? formatReleaseDate(detail.released) : 'Release'}
                </Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statBox}>
                <View style={styles.statValueRow}>
                  <Globe color={colors.accent} size={13} />
                  <Text style={styles.statValue}>
                    {detail?.languages?.length ? detail.languages.length : '—'}
                  </Text>
                </View>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {detail?.olang ? formatLanguage(detail.olang) : 'Languages'}
                </Text>
              </View>
            </View>

            {/* Scrollable Tab Bar */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabBar}
              contentContainerStyle={styles.tabBarContent}
            >
              {tabsMeta.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.tabBtn, active && styles.tabBtnActive]}
                    onPress={() => {
                      if (tab.id !== activeTab) {
                        hapticSelection();
                        setActiveTab(tab.id);
                      }
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={tab.label}
                  >
                    <Text
                      style={[styles.tabText, active && styles.tabTextActive]}
                    >
                      {tab.label}
                    </Text>
                    {tab.count !== undefined && (
                      <View
                        style={[
                          styles.tabCountBadge,
                          active && styles.tabCountBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tabCountText,
                            active && styles.tabCountTextActive,
                          ]}
                        >
                          {tab.count}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Active Tab Body */}
            <FadeInView
              key={activeTab}
              delay={0}
              duration={220}
              slideUpOffset={6}
            >
              {activeTab === 'Overview' && (
                <OverviewTab
                  key={vnId}
                  vnId={vnId}
                  detail={detail}
                  screenshots={screenshots}
                  quotes={quotes}
                  similarVNs={similarVNs}
                  cleanExtLinks={cleanExtLinks}
                  myListProps={{
                    isAuthenticated: Boolean(authToken),
                    hasAuthInfo: Boolean(authInfo),
                    canWriteList,
                    inUserList,
                    isUpdatingList,
                    listFeedback,
                    userLabels,
                    customLabels,
                    userVote,
                    userNotes,
                    savedNotes,
                    onChangeNotes: setUserNotes,
                    onUpdateList: handleUpdateList,
                    onAdjustScore: handleAdjustScore,
                    onSaveNotes: handleSaveNotes,
                    onDeleteFromList: handleDeleteFromList,
                    onOpenProfile: () =>
                      navigation.navigate('Main', { screen: 'ProfileTab' }),
                  }}
                  onOpenVndbLink={handleVndbLink}
                  onOpenScreenshot={(idx) => {
                    setLightboxIndex(idx);
                    setLightboxVisible(true);
                  }}
                  onOpenDeveloper={handleOpenDeveloper}
                  onOpenPlatform={handleOpenPlatform}
                  onOpenLanguage={handleOpenLanguage}
                  onOpenCharacter={(characterId) =>
                    navigation.push('CharacterDetails', { characterId })
                  }
                  onOpenSimilarVn={(similarVn) =>
                    navigation.push('Details', {
                      vn: similarVn,
                      vnId: similarVn.id,
                    })
                  }
                  onOpenVndbPage={handleOpenVndb}
                />
              )}
              {activeTab === 'Characters' && (
                <CharactersTab
                  key={vnId}
                  vnId={vnId}
                  characters={characters}
                  vaByCharId={vaByCharId}
                  defaultSpoilerLevel={defaultSpoilerLevel}
                  loading={loadingChars}
                  error={charsError}
                  hasMore={hasMoreChars}
                  loadingMore={loadingMoreChars}
                  onRetry={() => charsQuery.refetch()}
                  onLoadMore={handleLoadMoreChars}
                  onOpenCharacter={(char, voiceActors) =>
                    navigation.navigate('CharacterDetails', {
                      character: char,
                      characterId: char.id,
                      voiceActors,
                    })
                  }
                />
              )}
              {activeTab === 'Releases' && (
                <ReleasesTab
                  key={vnId}
                  releases={releases}
                  loading={loadingReleases}
                  error={releasesError}
                  hasMore={hasMoreReleases}
                  loadingMore={loadingMoreReleases}
                  onRetry={() => releasesQuery.refetch()}
                  onLoadMore={handleLoadMoreReleases}
                />
              )}
              {activeTab === 'Tags' && (
                <TagsTab
                  key={vnId}
                  tags={detail?.tags || []}
                  blurNsfw={blurNsfw}
                  defaultSpoilerLevel={defaultSpoilerLevel}
                  loading={loadingDetail}
                  onOpenTag={(tag) =>
                    navigation.navigate('Main', {
                      screen: 'SearchTab',
                      params: {
                        initialTagId: tag.id,
                        initialTagName: tag.name,
                      },
                    })
                  }
                />
              )}
              {activeTab === 'Staff' && (
                <StaffTab
                  key={vnId}
                  staff={detail?.staff || []}
                  va={detail?.va || []}
                  loading={loadingDetail}
                  onOpenStaff={(staffMember) =>
                    navigation.push('StaffDetails', {
                      staffId: staffMember.id,
                      staffName: staffMember.name,
                      staffOriginal: staffMember.original,
                    })
                  }
                  onOpenVoiceActorCharacter={(characterId, voiceActors) =>
                    navigation.navigate('CharacterDetails', {
                      characterId,
                      voiceActors,
                    })
                  }
                />
              )}
              {activeTab === 'Related' && (
                <RelatedTab
                  relations={detail?.relations || []}
                  loading={loadingDetail}
                  onOpenRelatedVn={(relId, vn) =>
                    navigation.push('Details', { vnId: relId, vn })
                  }
                />
              )}
            </FadeInView>
          </>
        )}
      </ScrollView>

      {bookmarkToast && (
        <View
          pointerEvents="none"
          style={[
            styles.bookmarkToast,
            { bottom: Math.max(insets.bottom, spacing.md) + spacing.md },
          ]}
        >
          <Bookmark color={colors.primary} fill={colors.primary} size={14} />
          <Text style={styles.bookmarkToastText}>{bookmarkToast}</Text>
        </View>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      <LightboxModal
        visible={lightboxVisible}
        images={screenshots}
        currentIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  backdropContainer: {
    width: '100%',
    height: 270,
    position: 'relative',
  },
  backdropImage: {
    width: '100%',
    height: '100%',
  },
  backdropGradient: {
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
  circleBtnActive: {
    backgroundColor: 'rgba(255, 46, 147, 0.22)',
    borderColor: colors.primaryBorder,
  },
  heroLockup: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    marginTop: -95,
    gap: spacing.md,
    alignItems: 'flex-end',
  },
  posterWrap: {
    width: 112,
    height: 162,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  titleBlock: {
    flex: 1,
    paddingBottom: 4,
  },
  devStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.round,
    backgroundColor: 'rgba(9, 9, 15, 0.7)',
    marginBottom: 6,
  },
  devStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  devStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.3,
    lineHeight: 27,
  },
  altTitle: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 3,
  },
  devLineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
  },
  devLine: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  devLineSep: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSubtle,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    marginHorizontal: spacing.md,
    marginTop: spacing.md + 4,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.xs,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  statValue: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '800',
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  tabBar: {
    marginTop: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabBarContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  tabTextActive: {
    color: colors.text,
  },
  tabCountBadge: {
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: borderRadius.round,
  },
  tabCountBadgeActive: {
    backgroundColor: colors.primaryMuted,
  },
  tabCountText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  tabCountTextActive: {
    color: colors.primary,
  },
  errorCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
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
  bookmarkToast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: borderRadius.round,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  bookmarkToastText: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
