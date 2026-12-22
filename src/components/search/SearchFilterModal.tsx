import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import {
  Building2,
  Calendar,
  Minus,
  Plus,
  Search,
  Star,
  Tag as TagIcon,
  X,
} from 'lucide-react-native';
import { Tag, searchTags } from '../../api/vndb';
import {
  FILTER_LANGUAGES,
  FILTER_LENGTHS,
  FILTER_PLATFORMS,
  formatLanguage,
  formatPlatform,
} from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

export type SortOption =
  | 'searchrank'
  | 'rating'
  | 'votecount'
  | 'released'
  | 'title';

export interface TagSelection {
  id: string;
  name: string;
}

export interface SearchFilterState {
  sort: SortOption;
  sortExplicit: boolean;
  platform: string | null;
  language: string | null;
  length: number | null;
  devStatus: number | null;
  includeTags: TagSelection[];
  excludeTags: TagSelection[];
  minYear: number | null;
  maxYear: number | null;
  minRating: number | null;
  producer: TagSelection | null;
}

const MAX_TAGS_PER_BUCKET = 5;

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'rating', label: 'Top Rated' },
  { id: 'votecount', label: 'Most Popular' },
  { id: 'released', label: 'Newest' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'searchrank', label: 'Relevance' },
];

const ERA_PRESETS: {
  label: string;
  minYear: number | null;
  maxYear: number | null;
}[] = [
  { label: '2020s', minYear: 2020, maxYear: 2029 },
  { label: '2010s', minYear: 2010, maxYear: 2019 },
  { label: '2000s', minYear: 2000, maxYear: 2009 },
  { label: 'Classic (≤1999)', minYear: null, maxYear: 1999 },
];

const RATING_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Any', value: null },
  { label: '7.0+', value: 7.0 },
  { label: '7.5+', value: 7.5 },
  { label: '8.0+', value: 8.0 },
  { label: '8.5+', value: 8.5 },
];

function parseOptionalYear(raw: string): number | null {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length !== 4) return null;
  const parsed = Number(digits);
  if (!Number.isFinite(parsed) || parsed < 1970 || parsed > 2100) {
    return null;
  }
  return parsed;
}

interface SearchFilterModalProps {
  visible: boolean;
  initialState: SearchFilterState;
  bottomInset: number;
  onClose: () => void;
  onApply: (next: SearchFilterState) => void;
}

export const SearchFilterModal: React.FC<SearchFilterModalProps> = ({
  visible,
  initialState,
  bottomInset,
  onClose,
  onApply,
}) => {
  const [draftSort, setDraftSort] = useState<SortOption>(initialState.sort);
  const [draftSortExplicit, setDraftSortExplicit] = useState(
    initialState.sortExplicit
  );
  const [draftPlatform, setDraftPlatform] = useState<string | null>(
    initialState.platform
  );
  const [draftLanguage, setDraftLanguage] = useState<string | null>(
    initialState.language
  );
  const [draftLength, setDraftLength] = useState<number | null>(
    initialState.length
  );
  const [draftDevStatus, setDraftDevStatus] = useState<number | null>(
    initialState.devStatus
  );
  const [draftIncludeTags, setDraftIncludeTags] = useState<TagSelection[]>(
    initialState.includeTags
  );
  const [draftExcludeTags, setDraftExcludeTags] = useState<TagSelection[]>(
    initialState.excludeTags
  );
  const [draftMinYearText, setDraftMinYearText] = useState(
    initialState.minYear ? String(initialState.minYear) : ''
  );
  const [draftMaxYearText, setDraftMaxYearText] = useState(
    initialState.maxYear ? String(initialState.maxYear) : ''
  );
  const [draftMinRating, setDraftMinRating] = useState<number | null>(
    initialState.minRating
  );
  const [draftProducer, setDraftProducer] = useState<TagSelection | null>(
    initialState.producer
  );

  const [tagMode, setTagMode] = useState<'include' | 'exclude'>('include');
  const [tagQuery, setTagQuery] = useState('');
  const [tagResults, setTagResults] = useState<Tag[]>([]);
  const [loadingTags, setLoadingTags] = useState(false);

  // Sync staged draft state each time modal opens
  useEffect(() => {
    if (!visible) return;
    setDraftSort(initialState.sort);
    setDraftSortExplicit(initialState.sortExplicit);
    setDraftPlatform(initialState.platform);
    setDraftLanguage(initialState.language);
    setDraftLength(initialState.length);
    setDraftDevStatus(initialState.devStatus);
    setDraftIncludeTags(initialState.includeTags);
    setDraftExcludeTags(initialState.excludeTags);
    setDraftMinYearText(
      initialState.minYear ? String(initialState.minYear) : ''
    );
    setDraftMaxYearText(
      initialState.maxYear ? String(initialState.maxYear) : ''
    );
    setDraftMinRating(initialState.minRating);
    setDraftProducer(initialState.producer);
    setTagMode('include');
    setTagQuery('');
    setTagResults([]);
  }, [visible, initialState]);

  // Live tag search inside filter modal with AbortController
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (tagQuery.trim().length < 2) {
        setTagResults([]);
        return;
      }
      try {
        setLoadingTags(true);
        const data = await searchTags(tagQuery.trim(), controller.signal);
        if (!controller.signal.aborted) {
          setTagResults(data.results);
        }
      } catch {
        if (!controller.signal.aborted) {
          setTagResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingTags(false);
        }
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tagQuery, visible]);

  const parsedMinYear = useMemo(
    () => parseOptionalYear(draftMinYearText),
    [draftMinYearText]
  );
  const parsedMaxYear = useMemo(
    () => parseOptionalYear(draftMaxYearText),
    [draftMaxYearText]
  );

  const draftFilterCount = useMemo(() => {
    let count = 0;
    if (draftPlatform) count++;
    if (draftLanguage) count++;
    if (draftLength) count++;
    if (draftDevStatus !== null) count++;
    count += draftIncludeTags.length;
    count += draftExcludeTags.length;
    if (parsedMinYear !== null || parsedMaxYear !== null) count++;
    if (draftMinRating !== null) count++;
    if (draftProducer) count++;
    return count;
  }, [
    draftPlatform,
    draftLanguage,
    draftLength,
    draftDevStatus,
    draftIncludeTags.length,
    draftExcludeTags.length,
    parsedMinYear,
    parsedMaxYear,
    draftMinRating,
    draftProducer,
  ]);

  const activeBucketFull =
    tagMode === 'include'
      ? draftIncludeTags.length >= MAX_TAGS_PER_BUCKET
      : draftExcludeTags.length >= MAX_TAGS_PER_BUCKET;

  const filteredSuggestions = useMemo(() => {
    const bucket = tagMode === 'include' ? draftIncludeTags : draftExcludeTags;
    const selectedIds = new Set(bucket.map((t) => t.id));
    return tagResults.filter((t) => !selectedIds.has(t.id)).slice(0, 8);
  }, [tagMode, draftIncludeTags, draftExcludeTags, tagResults]);

  const handleSelectTag = (tag: Tag) => {
    const entry: TagSelection = { id: tag.id, name: tag.name };
    if (tagMode === 'include') {
      if (draftIncludeTags.length >= MAX_TAGS_PER_BUCKET) return;
      setDraftIncludeTags((prev) =>
        prev.some((t) => t.id === entry.id) ? prev : [...prev, entry]
      );
      setDraftExcludeTags((prev) => prev.filter((t) => t.id !== entry.id));
    } else {
      if (draftExcludeTags.length >= MAX_TAGS_PER_BUCKET) return;
      setDraftExcludeTags((prev) =>
        prev.some((t) => t.id === entry.id) ? prev : [...prev, entry]
      );
      setDraftIncludeTags((prev) => prev.filter((t) => t.id !== entry.id));
    }
    setTagQuery('');
    setTagResults([]);
  };

  const resetDraftFilters = () => {
    setDraftPlatform(null);
    setDraftLanguage(null);
    setDraftLength(null);
    setDraftDevStatus(null);
    setDraftIncludeTags([]);
    setDraftExcludeTags([]);
    setDraftMinYearText('');
    setDraftMaxYearText('');
    setDraftMinRating(null);
    setDraftProducer(null);
    setDraftSort('rating');
    setDraftSortExplicit(false);
    setTagQuery('');
    setTagResults([]);
  };

  const handleApply = () => {
    let minYear = parsedMinYear;
    let maxYear = parsedMaxYear;
    if (minYear !== null && maxYear !== null && minYear > maxYear) {
      [minYear, maxYear] = [maxYear, minYear];
    }

    onApply({
      sort: draftSort,
      sortExplicit: draftSortExplicit,
      platform: draftPlatform,
      language: draftLanguage,
      length: draftLength,
      devStatus: draftDevStatus,
      includeTags: draftIncludeTags,
      excludeTags: draftExcludeTags,
      minYear,
      maxYear,
      minRating: draftMinRating,
      producer: draftProducer,
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.modalSheet,
            { paddingBottom: Math.max(bottomInset, spacing.md) },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filter & Sort</Text>
            <View style={styles.modalHeaderActions}>
              {draftFilterCount > 0 && (
                <TouchableOpacity onPress={resetDraftFilters}>
                  <Text style={styles.modalReset}>Reset</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close filter options"
              >
                <X color={colors.text} size={20} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.modalScroll}
          >
            {/* Sort */}
            <Text style={styles.filterGroupLabel}>Sort By</Text>
            <View style={styles.chipWrap}>
              {SORT_OPTIONS.map((opt) => {
                const active = draftSort === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      setDraftSort(opt.id);
                      setDraftSortExplicit(true);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Developer / Producer (when filtered via Details) */}
            {draftProducer && (
              <>
                <Text style={styles.filterGroupLabel}>Developer</Text>
                <View style={styles.selectedTagRow}>
                  <View style={styles.selectedTagPill}>
                    <Building2 color={colors.secondary} size={13} />
                    <Text style={styles.selectedTagText}>
                      {draftProducer.name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setDraftProducer(null)}>
                    <Text style={styles.removeTagLink}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* Multi-Tag Include & Exclude Picker */}
            <View style={styles.groupHeaderRow}>
              <Text style={styles.filterGroupLabelInline}>Tags</Text>
              <Text style={styles.groupHelper}>
                Up to {MAX_TAGS_PER_BUCKET} include / exclude
              </Text>
            </View>

            <View style={styles.tagModeToggle}>
              <TouchableOpacity
                style={[
                  styles.tagModeBtn,
                  tagMode === 'include' && styles.tagModeBtnIncludeActive,
                ]}
                onPress={() => setTagMode('include')}
              >
                <Plus
                  color={tagMode === 'include' ? '#FFF' : colors.primary}
                  size={13}
                />
                <Text
                  style={[
                    styles.tagModeBtnText,
                    tagMode === 'include' && styles.tagModeBtnTextActive,
                  ]}
                >
                  Include ({draftIncludeTags.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tagModeBtn,
                  tagMode === 'exclude' && styles.tagModeBtnExcludeActive,
                ]}
                onPress={() => setTagMode('exclude')}
              >
                <Minus
                  color={tagMode === 'exclude' ? '#FFF' : colors.error}
                  size={13}
                />
                <Text
                  style={[
                    styles.tagModeBtnText,
                    tagMode === 'exclude' && styles.tagModeBtnTextActive,
                  ]}
                >
                  Exclude ({draftExcludeTags.length})
                </Text>
              </TouchableOpacity>
            </View>

            {(draftIncludeTags.length > 0 || draftExcludeTags.length > 0) && (
              <View style={styles.selectedTagsWrap}>
                {draftIncludeTags.map((tag) => (
                  <TouchableOpacity
                    key={`inc-${tag.id}`}
                    style={styles.selectedIncludeChip}
                    onPress={() =>
                      setDraftIncludeTags((prev) =>
                        prev.filter((t) => t.id !== tag.id)
                      )
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Remove included tag ${tag.name}`}
                  >
                    <TagIcon color={colors.primary} size={11} />
                    <Text style={styles.selectedTagChipText}>{tag.name}</Text>
                    <X color={colors.textMuted} size={12} />
                  </TouchableOpacity>
                ))}
                {draftExcludeTags.map((tag) => (
                  <TouchableOpacity
                    key={`exc-${tag.id}`}
                    style={styles.selectedExcludeChip}
                    onPress={() =>
                      setDraftExcludeTags((prev) =>
                        prev.filter((t) => t.id !== tag.id)
                      )
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Remove excluded tag ${tag.name}`}
                  >
                    <Minus color={colors.error} size={11} />
                    <Text style={styles.selectedExcludeChipText}>
                      {tag.name}
                    </Text>
                    <X color={colors.textMuted} size={12} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View>
              <View
                style={[
                  styles.tagInputBox,
                  tagMode === 'exclude' && styles.tagInputBoxExclude,
                ]}
              >
                <Search color={colors.textMuted} size={15} />
                <TextInput
                  style={styles.tagInput}
                  placeholder={
                    activeBucketFull
                      ? `Maximum ${MAX_TAGS_PER_BUCKET} ${tagMode}d tags reached`
                      : tagMode === 'include'
                      ? 'Add tag to include (e.g. Mystery, Time Travel)...'
                      : 'Add tag to exclude (e.g. Horror, Kinetic Novel)...'
                  }
                  placeholderTextColor={colors.textMuted}
                  value={tagQuery}
                  onChangeText={setTagQuery}
                  editable={!activeBucketFull}
                  autoCapitalize="none"
                />
                {loadingTags && (
                  <ActivityIndicator size="small" color={colors.primary} />
                )}
              </View>

              {filteredSuggestions.length > 0 && (
                <View style={styles.tagSuggestions}>
                  {filteredSuggestions.map((tag) => (
                    <TouchableOpacity
                      key={tag.id}
                      style={styles.tagSuggestionItem}
                      onPress={() => handleSelectTag(tag)}
                    >
                      <View style={styles.tagSuggestionLeft}>
                        {tagMode === 'include' ? (
                          <Plus color={colors.primary} size={13} />
                        ) : (
                          <Minus color={colors.error} size={13} />
                        )}
                        <Text style={styles.tagSuggestionName}>{tag.name}</Text>
                      </View>
                      {tag.vn_count !== undefined && (
                        <Text style={styles.tagSuggestionCount}>
                          {tag.vn_count} VNs
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* Release Year Range */}
            <View style={styles.groupHeaderRow}>
              <Text style={styles.filterGroupLabelInline}>Release Year</Text>
              <Calendar color={colors.textMuted} size={14} />
            </View>
            <View style={styles.chipWrap}>
              {ERA_PRESETS.map((era) => {
                const active =
                  parsedMinYear === era.minYear &&
                  parsedMaxYear === era.maxYear;
                return (
                  <TouchableOpacity
                    key={era.label}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      if (active) {
                        setDraftMinYearText('');
                        setDraftMaxYearText('');
                      } else {
                        setDraftMinYearText(
                          era.minYear ? String(era.minYear) : ''
                        );
                        setDraftMaxYearText(
                          era.maxYear ? String(era.maxYear) : ''
                        );
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {era.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.yearInputsRow}>
              <View style={styles.yearInputWrap}>
                <Text style={styles.yearInputLabel}>From</Text>
                <TextInput
                  style={styles.yearInput}
                  placeholder="e.g. 2010"
                  placeholderTextColor={colors.textSubtle}
                  value={draftMinYearText}
                  onChangeText={(text) =>
                    setDraftMinYearText(text.replace(/[^0-9]/g, '').slice(0, 4))
                  }
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>
              <Text style={styles.yearDash}>–</Text>
              <View style={styles.yearInputWrap}>
                <Text style={styles.yearInputLabel}>To</Text>
                <TextInput
                  style={styles.yearInput}
                  placeholder="e.g. 2026"
                  placeholderTextColor={colors.textSubtle}
                  value={draftMaxYearText}
                  onChangeText={(text) =>
                    setDraftMaxYearText(text.replace(/[^0-9]/g, '').slice(0, 4))
                  }
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>
            </View>

            {/* Minimum Rating */}
            <View style={styles.groupHeaderRow}>
              <Text style={styles.filterGroupLabelInline}>Minimum Rating</Text>
              <Star color={colors.gold} size={14} fill={colors.gold} />
            </View>
            <View style={styles.chipWrap}>
              {RATING_OPTIONS.map((opt) => {
                const active = draftMinRating === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    style={[
                      styles.chip,
                      active &&
                        (opt.value !== null
                          ? styles.chipGoldActive
                          : styles.chipActive),
                    ]}
                    onPress={() => setDraftMinRating(opt.value)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active &&
                          (opt.value !== null
                            ? styles.chipGoldTextActive
                            : styles.chipTextActive),
                      ]}
                    >
                      {opt.value !== null ? `★ ${opt.label}` : opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Length */}
            <Text style={styles.filterGroupLabel}>Playtime Length</Text>
            <View style={styles.chipWrap}>
              {FILTER_LENGTHS.map((len) => {
                const active = draftLength === len.id;
                return (
                  <TouchableOpacity
                    key={len.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftLength(active ? null : len.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {len.label} ({len.sub})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Language */}
            <Text style={styles.filterGroupLabel}>Language</Text>
            <View style={styles.chipWrap}>
              {draftLanguage &&
                !FILTER_LANGUAGES.some((l) => l.id === draftLanguage) && (
                  <TouchableOpacity
                    style={[styles.chip, styles.chipActive]}
                    onPress={() => setDraftLanguage(null)}
                  >
                    <Text style={[styles.chipText, styles.chipTextActive]}>
                      {formatLanguage(draftLanguage)}
                    </Text>
                  </TouchableOpacity>
                )}
              {FILTER_LANGUAGES.map((lang) => {
                const active = draftLanguage === lang.id;
                return (
                  <TouchableOpacity
                    key={lang.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftLanguage(active ? null : lang.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {lang.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Platform */}
            <Text style={styles.filterGroupLabel}>Platform</Text>
            <View style={styles.chipWrap}>
              {draftPlatform &&
                !FILTER_PLATFORMS.some((p) => p.id === draftPlatform) && (
                  <TouchableOpacity
                    style={[styles.chip, styles.chipActive]}
                    onPress={() => setDraftPlatform(null)}
                  >
                    <Text style={[styles.chipText, styles.chipTextActive]}>
                      {formatPlatform(draftPlatform)}
                    </Text>
                  </TouchableOpacity>
                )}
              {FILTER_PLATFORMS.map((plat) => {
                const active = draftPlatform === plat.id;
                return (
                  <TouchableOpacity
                    key={plat.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftPlatform(active ? null : plat.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {plat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Development Status */}
            <Text style={styles.filterGroupLabel}>Development Status</Text>
            <View style={styles.chipWrap}>
              {[
                { id: 0, label: 'Finished' },
                { id: 1, label: 'In Development' },
                { id: 2, label: 'Cancelled' },
              ].map((st) => {
                const active = draftDevStatus === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setDraftDevStatus(active ? null : st.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {st.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <TouchableOpacity
            style={styles.applyBtn}
            onPress={handleApply}
            activeOpacity={0.85}
          >
            <Text style={styles.applyBtnText}>
              {draftFilterCount > 0
                ? `Apply Filters (${draftFilterCount})`
                : 'Apply Filters'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    maxHeight: '88%',
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
    paddingTop: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  modalReset: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md + 4,
    marginBottom: spacing.sm,
  },
  groupHelper: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  filterGroupLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: spacing.md + 4,
    marginBottom: spacing.sm,
  },
  filterGroupLabelInline: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: borderRadius.round,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipGoldActive: {
    backgroundColor: colors.goldMuted,
    borderColor: colors.gold,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFF',
    fontWeight: '700',
  },
  chipGoldTextActive: {
    color: colors.gold,
    fontWeight: '800',
  },
  selectedTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: borderRadius.md,
    padding: spacing.sm + 4,
  },
  selectedTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedTagText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  removeTagLink: {
    color: colors.error,
    fontSize: 13,
    fontWeight: '700',
  },
  tagModeToggle: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  tagModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagModeBtnIncludeActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tagModeBtnExcludeActive: {
    backgroundColor: colors.error,
    borderColor: colors.error,
  },
  tagModeBtnText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  tagModeBtnTextActive: {
    color: '#FFFFFF',
  },
  selectedTagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginBottom: spacing.sm,
  },
  selectedIncludeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.round,
  },
  selectedExcludeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.errorMuted,
    borderWidth: 1,
    borderColor: colors.error,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.round,
  },
  selectedTagChipText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  selectedExcludeChipText: {
    color: colors.error,
    fontSize: 12,
    fontWeight: '700',
  },
  tagInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  tagInputBoxExclude: {
    borderColor: colors.error,
  },
  tagInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },
  tagSuggestions: {
    marginTop: spacing.xs,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  tagSuggestionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  tagSuggestionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  tagSuggestionName: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  tagSuggestionCount: {
    color: colors.textMuted,
    fontSize: 11.5,
  },
  yearInputsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm + 2,
  },
  yearInputWrap: {
    flex: 1,
  },
  yearInputLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  yearInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 40,
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  yearDash: {
    color: colors.textMuted,
    fontSize: 18,
    paddingBottom: 9,
  },
  applyBtn: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#FFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
});
