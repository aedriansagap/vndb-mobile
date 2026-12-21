import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Eye } from 'lucide-react-native';
import { VNDetail } from '../../api/vndb';
import { SpoilerLevel } from '../../context/PreferencesContext';
import { ScaleButton } from '../animations/ScaleButton';
import { hapticSelection } from '../../utils/haptics';
import { formatTagCategory } from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

export interface TagsTabProps {
  tags: NonNullable<VNDetail['tags']>;
  blurNsfw: boolean;
  defaultSpoilerLevel: SpoilerLevel;
  loading: boolean;
  onOpenTag: (tag: { id: string; name: string }) => void;
}

const TAG_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'cont', label: 'Content' },
  { id: 'tech', label: 'Technical' },
  { id: 'ero', label: 'Sexual' },
] as const;

export const TagsTab: React.FC<TagsTabProps> = ({
  tags,
  blurNsfw,
  defaultSpoilerLevel,
  loading,
  onOpenTag,
}) => {
  const [tagSpoilerLevel, setTagSpoilerLevel] =
    useState<SpoilerLevel>(defaultSpoilerLevel);
  const [tagCategory, setTagCategory] = useState<
    'all' | 'cont' | 'tech' | 'ero'
  >('all');
  const [showAllTags, setShowAllTags] = useState(false);

  const filteredTags = useMemo(() => {
    return tags
      .filter((t) => !t.lie && t.name)
      .filter((t) => t.spoiler <= tagSpoilerLevel)
      .filter((t) => !(blurNsfw && t.category === 'ero' && tagCategory === 'all'))
      .filter((t) => tagCategory === 'all' || t.category === tagCategory)
      .sort((a, b) => b.rating - a.rating);
  }, [tags, tagSpoilerLevel, tagCategory, blurNsfw]);

  const visibleTags = showAllTags ? filteredTags : filteredTags.slice(0, 60);

  return (
    <View style={styles.tabContent}>
      <View style={styles.controlsBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {TAG_CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.miniFilterPill,
                tagCategory === cat.id && styles.miniFilterPillActive,
              ]}
              onPress={() => {
                if (tagCategory !== cat.id) {
                  hapticSelection();
                  setTagCategory(cat.id);
                }
              }}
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
              onPress={() => {
                if (tagSpoilerLevel !== lvl) {
                  hapticSelection();
                  setTagSpoilerLevel(lvl);
                }
              }}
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

      {loading ? (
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
                  onPress={() => {
                    hapticSelection();
                    onOpenTag({ id: tag.id, name: tag.name || tag.id });
                  }}
                >
                  <View style={styles.tagTop}>
                    <View
                      style={[
                        styles.tagDot,
                        { backgroundColor: catMeta.color },
                      ]}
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
});
