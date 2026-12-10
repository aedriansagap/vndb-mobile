import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Share,
  TextInput,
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
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  Mic,
  Quote as QuoteIcon,
  RefreshCw,
  Share2,
  Star,
  Trash2,
  Bookmark,
  Check,
  Eye,
  Monitor,
  Layers,
  ChevronRight,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Character,
  ExtLink,
  Release,
  VNDetail,
  deleteUserListEntry,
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
import { ScaleButton } from '../components/animations/ScaleButton';
import { SafeImage } from '../components/SafeImage';
import { VndbText } from '../components/VndbText';
import { LightboxModal } from '../components/LightboxModal';
import { SkeletonBox } from '../components/SkeletonLoader';
import { SpoilerLevel, usePreferences } from '../context/PreferencesContext';
import { useAuth } from '../context/AuthContext';
import { useBookmarks } from '../context/BookmarksContext';
import {
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from '../utils/haptics';
import {
  formatCharacterRole,
  formatCompactNumber,
  formatDevStatus,
  formatLanguage,
  formatLengthSummary,
  formatPlatform,
  formatProducerType,
  formatRating,
  formatRelation,
  formatReleaseDate,
  formatResolution,
  formatStaffRole,
  formatTagCategory,
  formatVoiced,
  getStaffRoleOrder,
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

const LIST_STATUSES = [
  { id: 1, label: 'Playing', color: colors.info },
  { id: 2, label: 'Finished', color: colors.success },
  { id: 3, label: 'Stalled', color: colors.warning },
  { id: 4, label: 'Dropped', color: colors.error },
  { id: 5, label: 'Wishlist', color: colors.accent },
  { id: 6, label: 'Blacklist', color: colors.textMuted },
];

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

  const [charRoleFilter, setCharRoleFilter] = useState<string>('all');
  const [charSpoilerLevel, setCharSpoilerLevel] =
    useState<SpoilerLevel>(defaultSpoilerLevel);

  const [releaseFilter, setReleaseFilter] = useState<
    'all' | 'official' | 'en' | 'patch'
  >('all');

  const [tagSpoilerLevel, setTagSpoilerLevel] =
    useState<SpoilerLevel>(defaultSpoilerLevel);
  const [tagCategory, setTagCategory] = useState<'all' | 'cont' | 'tech' | 'ero'>(
    'all'
  );
  const [showAllTags, setShowAllTags] = useState(false);
  const [showAllVa, setShowAllVa] = useState(false);

  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [aliasesExpanded, setAliasesExpanded] = useState(false);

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
    setSynopsisExpanded(false);
    setAliasesExpanded(false);
    setShowAllTags(false);
    setShowAllVa(false);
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

  // 3. Characters — lazy-loaded when user visits Cast tab (cuts initial mount calls!)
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

  const detail: VNDetail | null = detailQuery.data ?? (initialVn ? { ...initialVn } : null);
  const loadingDetail = detailQuery.isPending;
  const detailError = detailQuery.isError
    ? detailQuery.error instanceof Error
      ? detailQuery.error.message
      : 'Failed to load visual novel details'
    : null;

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
  const charsError = charsQuery.isError && characters.length === 0
    ? charsQuery.error instanceof Error
      ? charsQuery.error.message
      : 'Failed to load characters'
    : null;

  const loadingReleases = releasesQuery.isPending && releases.length === 0;
  const hasMoreReleases = Boolean(releasesQuery.hasNextPage);
  const loadingMoreReleases = releasesQuery.isFetchingNextPage;
  const releasesError = releasesQuery.isError && releases.length === 0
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
    (target: { type: 'vn' | 'character'; id: string }) => {
      if (target.type === 'vn') {
        if (target.id !== vnId) navigation.push('Details', { vnId: target.id });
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
    const map: Record<
      string,
      { name: string; original?: string | null; note?: string | null }[]
    > = {};
    (detail?.va || []).forEach((entry) => {
      const cId = entry.character?.id;
      if (!cId || !entry.staff?.name) return;
      if (!map[cId]) map[cId] = [];
      if (!map[cId].some((x) => x.name === entry.staff.name)) {
        map[cId].push({
          name: entry.staff.name,
          original: entry.staff.original,
          note: entry.note,
        });
      }
    });
    return map;
  }, [detail?.va]);

  // Characters sorted by role for this VN & filtered by spoiler / role
  const processedCharacters = useMemo(() => {
    return characters
      .map((char) => {
        const vnLink = char.vns?.find((v) => v.id === vnId);
        const role = vnLink?.role || 'side';
        const spoiler = vnLink?.spoiler ?? 0;
        return { char, role, spoiler, roleMeta: formatCharacterRole(role) };
      })
      .filter((item) => item.spoiler <= charSpoilerLevel)
      .filter(
        (item) => charRoleFilter === 'all' || item.role === charRoleFilter
      )
      .sort((a, b) => a.roleMeta.order - b.roleMeta.order);
  }, [characters, vnId, charSpoilerLevel, charRoleFilter]);

  // Filtered Releases
  const filteredReleases = useMemo(() => {
    return releases.filter((rel) => {
      if (releaseFilter === 'official') return Boolean(rel.official) && !rel.patch;
      if (releaseFilter === 'en')
        return (rel.languages || []).some((l) => l.lang === 'en');
      if (releaseFilter === 'patch') return Boolean(rel.patch);
      return true;
    });
  }, [releases, releaseFilter]);

  // Filtered Tags
  const filteredTags = useMemo(() => {
    const rawTags = detail?.tags || [];
    return rawTags
      .filter((t) => !t.lie && t.name)
      .filter((t) => t.spoiler <= tagSpoilerLevel)
      .filter((t) => !(blurNsfw && t.category === 'ero' && tagCategory === 'all'))
      .filter((t) => tagCategory === 'all' || t.category === tagCategory)
      .sort((a, b) => b.rating - a.rating);
  }, [detail?.tags, tagSpoilerLevel, tagCategory, blurNsfw]);

  // Grouped Staff
  const groupedStaff = useMemo(() => {
    const groups: Record<string, typeof detail extends null ? never : NonNullable<VNDetail['staff']>> = {};
    (detail?.staff || []).forEach((s) => {
      const roleKey = s.role || 'staff';
      if (!groups[roleKey]) groups[roleKey] = [];
      // Deduplicate same staff + role + note
      const dup = groups[roleKey].some(
        (x) => x.id === s.id && (x.note || '') === (s.note || '')
      );
      if (!dup) groups[roleKey].push(s);
    });
    return Object.entries(groups).sort(
      ([roleA], [roleB]) => getStaffRoleOrder(roleA) - getStaffRoleOrder(roleB)
    );
  }, [detail?.staff]);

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

  const renderOverview = () => (
    <View style={styles.tabContent}>
      {/* User List Management */}
      {authToken ? (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleRow}>
              <Bookmark color={colors.primary} size={17} />
              <Text style={styles.cardTitle}>My List</Text>
              {authInfo && !canWriteList && (
                <Text style={styles.readOnlyBadge}>Read-only</Text>
              )}
            </View>
            <View style={styles.cardHeaderRight}>
              {listFeedback ? (
                <Text style={styles.feedbackText}>{listFeedback}</Text>
              ) : null}
              {inUserList && canWriteList && (
                <TouchableOpacity
                  onPress={handleDeleteFromList}
                  disabled={isUpdatingList}
                  style={styles.deleteIconBtn}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove visual novel from list"
                >
                  <Trash2 color={colors.error} size={16} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.controlLabel}>Status</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {LIST_STATUSES.map((st) => {
              const active = userLabels.includes(st.id);
              return (
                <TouchableOpacity
                  key={st.id}
                  style={[
                    styles.statusPill,
                    active && {
                      backgroundColor: st.color,
                      borderColor: st.color,
                    },
                  ]}
                  onPress={() => handleUpdateList(undefined, st.id)}
                  disabled={isUpdatingList || !canWriteList}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Status ${st.label}`}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      active && styles.statusPillTextActive,
                    ]}
                  >
                    {st.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {customLabels.length > 0 && (
            <>
              <Text style={styles.controlLabel}>Custom Labels</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillRow}
              >
                {customLabels.map((lbl) => {
                  const active = userLabels.includes(lbl.id);
                  return (
                    <TouchableOpacity
                      key={lbl.id}
                      style={[
                        styles.statusPill,
                        active && {
                          backgroundColor: colors.primary,
                          borderColor: colors.primary,
                        },
                      ]}
                      onPress={() => handleUpdateList(undefined, lbl.id)}
                      disabled={isUpdatingList || !canWriteList}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Custom label ${lbl.label}`}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          active && styles.statusPillTextActive,
                        ]}
                      >
                        {lbl.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          <View style={styles.scoreHeaderRow}>
            <Text
              style={[styles.controlLabel, { marginTop: 0, marginBottom: 0 }]}
            >
              Your Score
            </Text>
            {userVote !== null && (
              <View style={styles.exactScoreBadge}>
                <Star color={colors.secondary} fill={colors.secondary} size={11} />
                <Text style={styles.exactScoreText}>
                  {(userVote / 10).toFixed(1)} / 10
                </Text>
              </View>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            <TouchableOpacity
              style={[
                styles.scorePill,
                userVote === null && styles.scorePillActive,
              ]}
              onPress={() => handleUpdateList(null, undefined)}
              disabled={isUpdatingList || !canWriteList}
              accessibilityRole="button"
              accessibilityState={{ selected: userVote === null }}
              accessibilityLabel="Clear score"
            >
              <Text
                style={[
                  styles.scorePillText,
                  userVote === null && styles.scorePillTextActive,
                ]}
              >
                None
              </Text>
            </TouchableOpacity>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
              const apiVote = score * 10;
              const isExact = userVote === apiVote;
              const isBucket =
                userVote !== null &&
                !isExact &&
                Math.floor(userVote / 10) === score;
              return (
                <TouchableOpacity
                  key={score}
                  style={[
                    styles.scorePill,
                    isExact && styles.scorePillActive,
                    isBucket && styles.scorePillPartial,
                  ]}
                  onPress={() => handleUpdateList(apiVote, undefined)}
                  disabled={isUpdatingList || !canWriteList}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isExact }}
                  accessibilityLabel={`Rate ${score} out of 10`}
                >
                  <Text
                    style={[
                      styles.scorePillText,
                      isExact && styles.scorePillTextActive,
                      isBucket && styles.scorePillTextPartial,
                    ]}
                  >
                    {score}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {canWriteList && userVote !== null && (
            <View style={styles.fineTuneRow}>
              <Text style={styles.fineTuneLabel}>Fine-tune</Text>
              <View style={styles.fineTuneControls}>
                {(
                  [
                    { delta: -5, label: '−0.5', a11y: 'Decrease score by 0.5' },
                    { delta: -1, label: '−0.1', a11y: 'Decrease score by 0.1' },
                    { delta: 1, label: '+0.1', a11y: 'Increase score by 0.1' },
                    { delta: 5, label: '+0.5', a11y: 'Increase score by 0.5' },
                  ] as const
                ).map((step) => {
                  const disabled =
                    isUpdatingList ||
                    (step.delta < 0 && userVote <= 10) ||
                    (step.delta > 0 && userVote >= 100);
                  return (
                    <TouchableOpacity
                      key={step.label}
                      style={[
                        styles.fineTuneBtn,
                        disabled && styles.fineTuneBtnDisabled,
                      ]}
                      onPress={() => handleAdjustScore(step.delta)}
                      disabled={disabled}
                      accessibilityRole="button"
                      accessibilityLabel={step.a11y}
                    >
                      <Text
                        style={[
                          styles.fineTuneBtnText,
                          disabled && styles.fineTuneBtnTextDisabled,
                        ]}
                      >
                        {step.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Personal Notes */}
          <Text style={styles.controlLabel}>Personal Notes</Text>
          <View style={styles.notesRow}>
            <TextInput
              style={styles.notesInput}
              placeholder="Add personal thoughts, route progress..."
              placeholderTextColor={colors.textSubtle}
              value={userNotes}
              onChangeText={setUserNotes}
              multiline
              editable={canWriteList}
            />
            {userNotes.trim() !== savedNotes && canWriteList && (
              <TouchableOpacity
                style={styles.saveNotesBtn}
                onPress={handleSaveNotes}
                disabled={isUpdatingList}
                accessibilityRole="button"
                accessibilityLabel="Save personal notes"
              >
                <Check color="#FFF" size={16} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.signInBanner}
          activeOpacity={0.85}
          onPress={() =>
            navigation.navigate('Main', { screen: 'ProfileTab' })
          }
          accessibilityRole="button"
          accessibilityLabel="Connect your VNDB token in Profile"
        >
          <Bookmark color={colors.primary} size={18} />
          <View style={{ flex: 1 }}>
            <Text style={styles.signInBannerTitle}>
              Track this Visual Novel
            </Text>
            <Text style={styles.signInBannerSub}>
              Connect your VNDB token in Profile to rate, label & add notes.
            </Text>
          </View>
          <ChevronRight color={colors.textMuted} size={18} />
        </TouchableOpacity>
      )}

      {/* Synopsis */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Synopsis</Text>
        <View style={styles.card}>
          <VndbText
            text={detail?.description}
            numberOfLines={synopsisExpanded ? undefined : 7}
            onNavigateVndbLink={handleVndbLink}
          />
          {detail?.description && detail.description.length > 300 && (
            <TouchableOpacity
              onPress={() => setSynopsisExpanded((p) => !p)}
              style={styles.expandToggle}
            >
              <Text style={styles.expandToggleText}>
                {synopsisExpanded ? 'Show less' : 'Read full synopsis'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Screenshots Carousel */}
      {screenshots.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Screenshots</Text>
            <Text style={styles.sectionMeta}>{screenshots.length} images</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.screenshotsRow}
          >
            {screenshots.map((shot, idx) => (
              <ScaleButton
                key={shot.id || idx}
                style={styles.screenshotCard}
                onPress={() => {
                  hapticSelection();
                  setLightboxIndex(idx);
                  setLightboxVisible(true);
                }}
                accessibilityLabel={`Open screenshot ${idx + 1} of ${screenshots.length}`}
              >
                <SafeImage
                  uri={shot.thumbnail || shot.url}
                  sexual={shot.sexual}
                  violence={shot.violence}
                  style={styles.screenshotImg}
                  compactBadge
                />
              </ScaleButton>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Structured Information Table */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Information</Text>
        <View style={styles.card}>
          {detail?.developers && detail.developers.length > 0 && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Developer</Text>
              <View style={styles.infoValueCol}>
                {detail.developers.map((dev) => (
                  <TouchableOpacity
                    key={dev.id}
                    onPress={() => handleOpenDeveloper(dev)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`Browse visual novels by ${dev.name}`}
                  >
                    <Text style={styles.infoValueLink}>
                      {dev.name}
                      {dev.type ? ` (${formatProducerType(dev.type)})` : ''}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>VNDB ID</Text>
            <Text style={styles.infoValueMono} selectable>
              {vnId}
            </Text>
          </View>

          {detail?.olang && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Original Language</Text>
              <TouchableOpacity
                onPress={() => handleOpenLanguage(detail.olang!)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`Browse visual novels in ${formatLanguage(detail.olang)}`}
              >
                <Text style={styles.infoValueLink}>
                  {formatLanguage(detail.olang)}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {(detail?.rating || detail?.average) && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Community Rating</Text>
              <View style={styles.infoValueCol}>
                <Text style={styles.infoValue}>
                  {formatRating(detail.rating) || '—'} Bayesian
                  {detail.average
                    ? ` · ${formatRating(detail.average)} raw avg`
                    : ''}
                </Text>
                {detail.votecount ? (
                  <Text style={styles.infoSub}>
                    Based on {detail.votecount.toLocaleString()} votes
                  </Text>
                ) : null}
              </View>
            </View>
          )}

          {(detail?.length || detail?.length_minutes) && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Playtime</Text>
              <View style={styles.infoValueCol}>
                <Text style={styles.infoValue}>
                  {lengthInfo.primary}
                  {lengthInfo.secondary ? ` (${lengthInfo.secondary})` : ''}
                </Text>
                {detail.length_votes ? (
                  <Text style={styles.infoSub}>
                    Average from {detail.length_votes.toLocaleString()} playtime
                    votes
                  </Text>
                ) : null}
              </View>
            </View>
          )}

          {detail?.aliases && detail.aliases.length > 0 && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Aliases</Text>
              <View style={styles.infoValueCol}>
                <Text
                  style={styles.infoValue}
                  numberOfLines={aliasesExpanded ? undefined : 2}
                >
                  {detail.aliases.join(' · ')}
                </Text>
                {detail.aliases.length > 2 && (
                  <TouchableOpacity
                    onPress={() => setAliasesExpanded((p) => !p)}
                  >
                    <Text style={styles.miniLink}>
                      {aliasesExpanded
                        ? 'Collapse'
                        : `Show all ${detail.aliases.length}`}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* Platforms */}
          {detail?.platforms && detail.platforms.length > 0 && (
            <View style={styles.infoBlock}>
              <View style={styles.infoBlockHeader}>
                <Monitor color={colors.secondary} size={14} />
                <Text style={styles.infoBlockLabel}>
                  Platforms ({detail.platforms.length})
                </Text>
              </View>
              <View style={styles.badgeWrap}>
                {detail.platforms.map((plat) => (
                  <TouchableOpacity
                    key={plat}
                    style={styles.platformBadge}
                    onPress={() => {
                      hapticSelection();
                      navigation.navigate('Main', {
                        screen: 'SearchTab',
                        params: { initialPlatform: plat },
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Browse visual novels on ${formatPlatform(plat)}`}
                  >
                    <Text style={styles.platformBadgeText}>
                      {formatPlatform(plat)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Languages */}
          {detail?.languages && detail.languages.length > 0 && (
            <View style={[styles.infoBlock, { borderBottomWidth: 0 }]}>
              <View style={styles.infoBlockHeader}>
                <Globe color={colors.accent} size={14} />
                <Text style={styles.infoBlockLabel}>
                  Available Languages ({detail.languages.length})
                </Text>
              </View>
              <View style={styles.badgeWrap}>
                {detail.languages.map((lang) => (
                  <TouchableOpacity
                    key={lang}
                    style={styles.langBadge}
                    onPress={() => handleOpenLanguage(lang)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={`Browse visual novels in ${formatLanguage(lang)}`}
                  >
                    <Text style={styles.langBadgeText}>
                      {formatLanguage(lang)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Community Quotes */}
      {quotes.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notable Quotes</Text>
          {quotes.slice(0, 3).map((q) => (
            <View key={q.id} style={styles.quoteItem}>
              <QuoteIcon color={colors.accent} size={14} />
              <View style={{ flex: 1 }}>
                <Text style={styles.quoteBody}>“{q.quote}”</Text>
                {q.character?.name ? (
                  q.character.id ? (
                    <TouchableOpacity
                      onPress={() => {
                        hapticSelection();
                        navigation.push('CharacterDetails', {
                          characterId: q.character!.id,
                        });
                      }}
                      activeOpacity={0.75}
                      style={styles.quoteAuthorBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Open character ${q.character.name}`}
                    >
                      <Text style={styles.quoteAuthorLink}>
                        — {q.character.name}
                      </Text>
                      <ChevronRight color={colors.accent} size={13} />
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.quoteAuthor}>— {q.character.name}</Text>
                  )
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* External Links */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Links</Text>
        <View style={styles.extLinksWrap}>
          <TouchableOpacity
            style={[styles.extLinkBtn, styles.extLinkPrimary]}
            onPress={handleOpenVndb}
          >
            <ExternalLink color={colors.primary} size={13} />
            <Text style={[styles.extLinkText, { color: colors.primary }]}>
              VNDB Page
            </Text>
          </TouchableOpacity>
          {cleanExtLinks.map((link, idx) => (
            <TouchableOpacity
              key={`${link.url}-${idx}`}
              style={styles.extLinkBtn}
              onPress={() => Linking.openURL(link.url).catch(() => {})}
            >
              <ExternalLink color={colors.textMuted} size={13} />
              <Text style={styles.extLinkText}>{link.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderCharacters = () => (
    <View style={styles.tabContent}>
      {/* Role & Spoiler Controls */}
      <View style={styles.controlsBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {[
            { id: 'all', label: 'All Roles' },
            { id: 'main', label: 'Protagonist' },
            { id: 'primary', label: 'Main' },
            { id: 'side', label: 'Side' },
            { id: 'appears', label: 'Cameo' },
          ].map((r) => (
            <TouchableOpacity
              key={r.id}
              style={[
                styles.miniFilterPill,
                charRoleFilter === r.id && styles.miniFilterPillActive,
              ]}
              onPress={() => setCharRoleFilter(r.id)}
            >
              <Text
                style={[
                  styles.miniFilterText,
                  charRoleFilter === r.id && styles.miniFilterTextActive,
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
                charSpoilerLevel === lvl && styles.spoilerBtnActive,
              ]}
              onPress={() => setCharSpoilerLevel(lvl)}
            >
              <Text
                style={[
                  styles.spoilerBtnText,
                  charSpoilerLevel === lvl && styles.spoilerBtnTextActive,
                ]}
              >
                {lvl === 0 ? 'None' : lvl === 1 ? 'Minor' : 'All'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {loadingChars ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : charsError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{charsError}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => charsQuery.refetch()}
          >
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
                  onPress={() =>
                    navigation.navigate('CharacterDetails', {
                      character: char,
                      characterId: char.id,
                      voiceActors: vas,
                    })
                  }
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

      {hasMoreChars && !loadingChars && (
        <TouchableOpacity
          style={styles.loadMoreBtn}
          onPress={handleLoadMoreChars}
          disabled={loadingMoreChars}
        >
          {loadingMoreChars ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.loadMoreText}>Load More Characters</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  const renderReleases = () => (
    <View style={styles.tabContent}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.pillRow, { marginBottom: spacing.md }]}
      >
        {(
          [
            { id: 'all', label: `All (${releases.length}${hasMoreReleases ? '+' : ''})` },
            { id: 'official', label: 'Official' },
            { id: 'en', label: 'English' },
            { id: 'patch', label: 'Patches' },
          ] as const
        ).map((f) => (
          <TouchableOpacity
            key={f.id}
            style={[
              styles.miniFilterPill,
              releaseFilter === f.id && styles.miniFilterPillActive,
            ]}
            onPress={() => setReleaseFilter(f.id)}
          >
            <Text
              style={[
                styles.miniFilterText,
                releaseFilter === f.id && styles.miniFilterTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loadingReleases ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : releasesError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{releasesError}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => releasesQuery.refetch()}
          >
            <RefreshCw color={colors.text} size={14} />
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredReleases.length === 0 ? (
        <Text style={styles.emptyText}>No releases match this filter.</Text>
      ) : (
        filteredReleases.map((release) => {
          const voicedLabel = formatVoiced(release.voiced);
          const resLabel = formatResolution(release.resolution);
          const publishers = (release.producers || [])
            .filter((p) => p.publisher)
            .map((p) => p.name);
          const primaryLink = release.extlinks?.[0];

          return (
            <View key={release.id} style={styles.releaseCard}>
              <View style={styles.releaseTopRow}>
                <Text style={styles.releaseTitle}>{release.title}</Text>
                <Text style={styles.releaseDate}>
                  {formatReleaseDate(release.released)}
                </Text>
              </View>

              {/* Status & Age Badges */}
              <View style={styles.releaseBadges}>
                {release.official ? (
                  <View
                    style={[
                      styles.relPill,
                      { backgroundColor: colors.successMuted },
                    ]}
                  >
                    <Text
                      style={[styles.relPillText, { color: colors.success }]}
                    >
                      Official
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.relPill,
                      { backgroundColor: colors.surfaceElevated },
                    ]}
                  >
                    <Text style={styles.relPillText}>Unofficial</Text>
                  </View>
                )}

                {release.patch && (
                  <View
                    style={[
                      styles.relPill,
                      { backgroundColor: colors.accentMuted },
                    ]}
                  >
                    <Text style={[styles.relPillText, { color: colors.accent }]}>
                      Patch
                    </Text>
                  </View>
                )}

                {release.freeware && (
                  <View
                    style={[
                      styles.relPill,
                      { backgroundColor: colors.infoMuted },
                    ]}
                  >
                    <Text style={[styles.relPillText, { color: colors.info }]}>
                      Freeware
                    </Text>
                  </View>
                )}

                {release.minage !== undefined && release.minage !== null && (
                  <View
                    style={[
                      styles.relPill,
                      {
                        backgroundColor:
                          release.minage >= 18
                            ? colors.primaryMuted
                            : colors.surfaceElevated,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.relPillText,
                        release.minage >= 18 && { color: colors.primary },
                      ]}
                    >
                      {release.minage === 0 ? 'All Ages' : `${release.minage}+`}
                    </Text>
                  </View>
                )}

                {release.uncensored === true && (
                  <View
                    style={[
                      styles.relPill,
                      { backgroundColor: colors.warningMuted },
                    ]}
                  >
                    <Text
                      style={[styles.relPillText, { color: colors.warning }]}
                    >
                      Uncensored
                    </Text>
                  </View>
                )}
              </View>

              {/* Languages & Platforms */}
              <View style={styles.releaseMetaRow}>
                {(release.languages || []).map((l) => (
                  <View key={l.lang} style={styles.relLangChip}>
                    <Text style={styles.relLangText}>
                      {formatLanguage(l.lang)}
                      {l.mtl ? ' (MTL)' : ''}
                    </Text>
                  </View>
                ))}
                {(release.platforms || []).map((p) => (
                  <View key={p} style={styles.relPlatChip}>
                    <Text style={styles.relPlatText}>{formatPlatform(p)}</Text>
                  </View>
                ))}
              </View>

              {/* Technical Specs Row */}
              {(voicedLabel ||
                resLabel ||
                release.engine ||
                publishers.length > 0) && (
                <View style={styles.releaseSpecs}>
                  {publishers.length > 0 && (
                    <Text style={styles.relSpecText}>
                      Publisher: {publishers.join(', ')}
                    </Text>
                  )}
                  <Text style={styles.relSpecMuted}>
                    {[voicedLabel, resLabel, release.engine]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              )}

              {primaryLink && (
                <TouchableOpacity
                  style={styles.relLinkBtn}
                  onPress={() => Linking.openURL(primaryLink.url).catch(() => {})}
                >
                  <ExternalLink color={colors.secondary} size={12} />
                  <Text style={styles.relLinkText}>{primaryLink.label}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })
      )}

      {hasMoreReleases && !loadingReleases && (
        <TouchableOpacity
          style={styles.loadMoreBtn}
          onPress={handleLoadMoreReleases}
          disabled={loadingMoreReleases}
        >
          {loadingMoreReleases ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.loadMoreText}>Load More Releases</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  const renderTags = () => {
    const visibleTags = showAllTags ? filteredTags : filteredTags.slice(0, 60);
    return (
    <View style={styles.tabContent}>
      <View style={styles.controlsBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'cont', label: 'Content' },
              { id: 'tech', label: 'Technical' },
              { id: 'ero', label: 'Sexual' },
            ] as const
          ).map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.miniFilterPill,
                tagCategory === cat.id && styles.miniFilterPillActive,
              ]}
              onPress={() => setTagCategory(cat.id)}
            >
              <Text
                style={[
                  styles.miniFilterText,
                  tagCategory === cat.id && styles.miniFilterTextActive,
                ]}
              >
                {cat.label}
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
                tagSpoilerLevel === lvl && styles.spoilerBtnActive,
              ]}
              onPress={() => setTagSpoilerLevel(lvl)}
            >
              <Text
                style={[
                  styles.spoilerBtnText,
                  tagSpoilerLevel === lvl && styles.spoilerBtnTextActive,
                ]}
              >
                {lvl === 0 ? 'None' : lvl === 1 ? 'Minor' : 'All'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={styles.tagHint}>
        Tap any tag to discover similar visual novels.
      </Text>

      {loadingDetail ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : filteredTags.length === 0 ? (
        <Text style={styles.emptyText}>No tags match the selected filters.</Text>
      ) : (
        <>
          <View style={styles.tagsWrap}>
            {visibleTags.map((tag) => {
              const catMeta = formatTagCategory(tag.category);
              const pct = Math.min(100, Math.max(15, (tag.rating / 3) * 100));
              return (
                <ScaleButton
                  key={tag.id}
                  style={styles.tagPill}
                  onPress={() =>
                    navigation.navigate('Main', {
                      screen: 'SearchTab',
                      params: {
                        initialTagId: tag.id,
                        initialTagName: tag.name || tag.id,
                      },
                    })
                  }
                >
                  <View style={styles.tagTop}>
                    <View
                      style={[styles.tagDot, { backgroundColor: catMeta.color }]}
                    />
                    <Text style={styles.tagName}>{tag.name}</Text>
                    <Text style={styles.tagScore}>{tag.rating.toFixed(1)}</Text>
                    {tag.spoiler > 0 && (
                      <Text style={styles.tagSpoilerMark}>
                        {tag.spoiler === 2 ? '!!' : '!'}
                      </Text>
                    )}
                  </View>
                  <View style={styles.tagBarTrack}>
                    <View
                      style={[
                        styles.tagBarFill,
                        { width: `${pct}%`, backgroundColor: catMeta.color },
                      ]}
                    />
                  </View>
                </ScaleButton>
              );
            })}
          </View>
          {filteredTags.length > 60 && (
            <TouchableOpacity
              style={styles.loadMoreBtn}
              onPress={() => setShowAllTags((prev) => !prev)}
            >
              <Text style={styles.loadMoreText}>
                {showAllTags
                  ? 'Show Fewer Tags'
                  : `Show All ${filteredTags.length} Tags`}
              </Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
    );
  };

  const renderStaff = () => {
    const allVa = detail?.va || [];
    const visibleVa = showAllVa ? allVa : allVa.slice(0, 40);
    return (
    <View style={styles.tabContent}>
      {loadingDetail ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : groupedStaff.length === 0 && allVa.length === 0 ? (
        <Text style={styles.emptyText}>No staff credits listed.</Text>
      ) : (
        <>
          {groupedStaff.map(([role, members]) => (
            <View key={role} style={styles.staffGroup}>
              <Text style={styles.staffRoleTitle}>
                {formatStaffRole(role)} ({members.length})
              </Text>
              <View style={styles.card}>
                {members.map((m, idx) => (
                  <View
                    key={`${m.id}-${idx}`}
                    style={[
                      styles.staffRow,
                      idx === members.length - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.staffName}>{m.name}</Text>
                      {m.original ? (
                        <Text style={styles.staffOriginal}>{m.original}</Text>
                      ) : null}
                    </View>
                    {m.note ? (
                      <Text style={styles.staffNote} numberOfLines={2}>
                        {m.note}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ))}

          {allVa.length > 0 && (
            <View style={styles.staffGroup}>
              <Text style={styles.staffRoleTitle}>
                Voice Cast ({allVa.length})
              </Text>
              <View style={styles.card}>
                {visibleVa.map((entry, idx) => (
                  <TouchableOpacity
                    key={`${entry.character.id}-${entry.staff.id}-${idx}`}
                    style={[
                      styles.staffRow,
                      idx === visibleVa.length - 1 && {
                        borderBottomWidth: 0,
                      },
                    ]}
                    onPress={() =>
                      navigation.navigate('CharacterDetails', {
                        characterId: entry.character.id,
                        voiceActors: [
                          {
                            name: entry.staff.name,
                            original: entry.staff.original,
                            note: entry.note,
                          },
                        ],
                      })
                    }
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.staffName}>
                        {entry.character.name}
                      </Text>
                      {entry.note ? (
                        <Text style={styles.staffOriginal}>{entry.note}</Text>
                      ) : null}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.vaName}>{entry.staff.name}</Text>
                      {entry.staff.original ? (
                        <Text style={styles.staffOriginal}>
                          {entry.staff.original}
                        </Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
              {allVa.length > 40 && (
                <TouchableOpacity
                  style={styles.loadMoreBtn}
                  onPress={() => setShowAllVa((prev) => !prev)}
                >
                  <Text style={styles.loadMoreText}>
                    {showAllVa
                      ? 'Show Fewer Voice Actors'
                      : `Show All ${allVa.length} Voice Actors`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </>
      )}
    </View>
    );
  };

  const renderRelated = () => (
    <View style={styles.tabContent}>
      {loadingDetail ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : !detail?.relations || detail.relations.length === 0 ? (
        <Text style={styles.emptyText}>No related visual novels found.</Text>
      ) : (
        detail.relations.map((rel) => (
          <ScaleButton
            key={rel.id}
            style={styles.relatedCard}
            onPress={() =>
              navigation.push('Details', {
                vnId: rel.id,
                vn: {
                  id: rel.id,
                  title: rel.title,
                  alttitle: rel.alttitle || null,
                  released: rel.released,
                  rating: rel.rating ?? null,
                  image: rel.image || null,
                  description: null,
                },
              })
            }
          >
            <SafeImage
              uri={rel.image?.thumbnail || rel.image?.url}
              sexual={rel.image?.sexual}
              violence={rel.image?.violence}
              style={styles.relatedImage}
              compactBadge
            />
            <View style={styles.relatedBody}>
              <View style={styles.relatedTopBadges}>
                <View style={styles.relationTypePill}>
                  <Layers color={colors.secondary} size={11} />
                  <Text style={styles.relationTypeText}>
                    {formatRelation(rel.relation)}
                  </Text>
                </View>
                {!rel.relation_official && (
                  <Text style={styles.unofficialLabel}>Unofficial</Text>
                )}
              </View>

              <Text style={styles.relatedTitle} numberOfLines={2}>
                {rel.title}
              </Text>
              {rel.alttitle ? (
                <Text style={styles.relatedAlt} numberOfLines={1}>
                  {rel.alttitle}
                </Text>
              ) : null}

              <View style={styles.relatedMeta}>
                {rel.rating ? (
                  <View style={styles.relatedRating}>
                    <Star color={colors.gold} fill={colors.gold} size={12} />
                    <Text style={styles.relatedRatingText}>
                      {formatRating(rel.rating)}
                    </Text>
                  </View>
                ) : null}
                {rel.released ? (
                  <Text style={styles.relatedDate}>
                    {formatReleaseDate(rel.released)}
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
        ))
      )}
    </View>
  );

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
                  style={[styles.devStatusText, { color: devStatusInfo.color }]}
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
                  <Text style={styles.altTitle} numberOfLines={2} selectable>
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
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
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
        <FadeInView key={activeTab} delay={0} duration={220} slideUpOffset={6}>
          {activeTab === 'Overview' && renderOverview()}
          {activeTab === 'Characters' && renderCharacters()}
          {activeTab === 'Releases' && renderReleases()}
          {activeTab === 'Tags' && renderTags()}
          {activeTab === 'Staff' && renderStaff()}
          {activeTab === 'Related' && renderRelated()}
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
  tabContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  section: {
    marginTop: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  sectionMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  feedbackText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  deleteIconBtn: {
    padding: 5,
    backgroundColor: colors.errorMuted,
    borderRadius: borderRadius.sm,
  },
  controlLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: spacing.sm + 2,
    marginBottom: spacing.xs + 2,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusPill: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
  },
  statusPillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  statusPillTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  scorePill: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 40,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
    alignItems: 'center',
  },
  scorePillActive: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  scorePillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  scorePillTextActive: {
    color: '#09090F',
    fontWeight: '900',
  },
  notesRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  notesInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: 13.5,
    minHeight: 42,
  },
  saveNotesBtn: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  signInBannerTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '800',
  },
  signInBannerSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  expandToggle: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
  },
  expandToggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  screenshotsRow: {
    gap: spacing.sm + 2,
  },
  screenshotCard: {
    width: 224,
    height: 132,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  screenshotImg: {
    width: '100%',
    height: '100%',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    width: 118,
  },
  infoValueCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  infoValue: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  infoValueMono: {
    color: colors.secondary,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  infoSub: {
    color: colors.textMuted,
    fontSize: 11.5,
    marginTop: 2,
    textAlign: 'right',
  },
  miniLink: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  infoBlock: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.sm,
  },
  infoBlockLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  badgeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  platformBadge: {
    backgroundColor: colors.secondaryMuted,
    borderWidth: 1,
    borderColor: colors.secondaryBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  platformBadgeText: {
    color: colors.secondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  langBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  langBadgeText: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  quoteItem: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  quoteBody: {
    color: colors.textSecondary,
    fontSize: 13.5,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  quoteAuthor: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  extLinksWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  extLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadius.round,
  },
  extLinkPrimary: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primaryBorder,
  },
  extLinkText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  controlsBar: {
    marginBottom: spacing.md,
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
  releaseCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  releaseTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.xs + 2,
  },
  releaseTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  releaseDate: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  releaseBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: spacing.sm,
  },
  relPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
  },
  relPillText: {
    color: colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
  },
  releaseMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  relLangChip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  relLangText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  relPlatChip: {
    backgroundColor: colors.secondaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  relPlatText: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: '700',
  },
  releaseSpecs: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 2,
  },
  relSpecText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  relSpecMuted: {
    color: colors.textMuted,
    fontSize: 11.5,
  },
  relLinkBtn: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
  },
  relLinkText: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '700',
  },
  tagHint: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: spacing.sm + 2,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tagPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: 11,
    paddingVertical: 7,
    minWidth: 90,
  },
  tagTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tagName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  tagScore: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  tagSpoilerMark: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '900',
  },
  tagBarTrack: {
    height: 2.5,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 2,
    marginTop: 5,
    overflow: 'hidden',
  },
  tagBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  staffGroup: {
    marginBottom: spacing.md,
  },
  staffRoleTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: spacing.sm,
  },
  staffRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  staffName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  staffOriginal: {
    color: colors.textMuted,
    fontSize: 11.5,
    marginTop: 1,
  },
  staffNote: {
    color: colors.textSecondary,
    fontSize: 12,
    maxWidth: '45%',
    textAlign: 'right',
  },
  vaName: {
    color: colors.accent,
    fontSize: 13.5,
    fontWeight: '700',
  },
  relatedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm + 2,
  },
  relatedImage: {
    width: 78,
    height: 112,
  },
  relatedBody: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  relatedTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  relationTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
  },
  relationTypeText: {
    color: colors.secondary,
    fontSize: 10.5,
    fontWeight: '800',
  },
  unofficialLabel: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontStyle: 'italic',
  },
  relatedTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  relatedAlt: {
    color: colors.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  relatedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 6,
  },
  relatedRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  relatedRatingText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  relatedDate: {
    color: colors.textMuted,
    fontSize: 12,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  readOnlyBadge: {
    color: colors.warning,
    backgroundColor: colors.warningMuted,
    fontSize: 10.5,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
    overflow: 'hidden',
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
  circleBtnActive: {
    backgroundColor: 'rgba(255, 46, 147, 0.22)',
    borderColor: colors.primaryBorder,
  },
  scoreHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm + 2,
    marginBottom: spacing.xs + 2,
  },
  exactScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.secondaryMuted,
    borderWidth: 1,
    borderColor: colors.secondaryBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: borderRadius.round,
  },
  exactScoreText: {
    color: colors.secondary,
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  scorePillPartial: {
    backgroundColor: colors.secondaryMuted,
    borderColor: colors.secondaryBorder,
  },
  scorePillTextPartial: {
    color: colors.secondary,
    fontWeight: '800',
  },
  fineTuneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  fineTuneLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fineTuneControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fineTuneBtn: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.sm,
  },
  fineTuneBtnDisabled: {
    opacity: 0.35,
  },
  fineTuneBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  fineTuneBtnTextDisabled: {
    color: colors.textSubtle,
  },
  infoValueLink: {
    color: colors.primary,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
  },
  quoteAuthorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    marginTop: 5,
  },
  quoteAuthorLink: {
    color: colors.accent,
    fontSize: 12,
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
