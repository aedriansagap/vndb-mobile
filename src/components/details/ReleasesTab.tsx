import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { ExternalLink, RefreshCw } from 'lucide-react-native';
import { Release } from '../../api/vndb';
import { hapticSelection } from '../../utils/haptics';
import {
  formatLanguage,
  formatPlatform,
  formatReleaseDate,
  formatResolution,
  formatVoiced,
} from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

export interface ReleasesTabProps {
  releases: Release[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
}

export const ReleasesTab: React.FC<ReleasesTabProps> = ({
  releases,
  loading,
  error,
  hasMore,
  loadingMore,
  onRetry,
  onLoadMore,
}) => {
  const [releaseFilter, setReleaseFilter] = useState<
    'all' | 'official' | 'en' | 'patch'
  >('all');

  const filteredReleases = useMemo(() => {
    return releases.filter((rel) => {
      if (releaseFilter === 'official') return Boolean(rel.official) && !rel.patch;
      if (releaseFilter === 'en') {
        return (rel.languages || []).some((l) => l.lang === 'en');
      }
      if (releaseFilter === 'patch') return Boolean(rel.patch);
      return true;
    });
  }, [releases, releaseFilter]);

  return (
    <View style={styles.tabContent}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.pillRow, { marginBottom: spacing.md }]}
      >
        {(
          [
            {
              id: 'all',
              label: `All (${releases.length}${hasMore ? '+' : ''})`,
            },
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
            onPress={() => {
              if (releaseFilter !== f.id) {
                hapticSelection();
                setReleaseFilter(f.id);
              }
            }}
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

      {loading ? (
        <ActivityIndicator
          size="small"
          color={colors.primary}
          style={{ marginTop: spacing.lg }}
        />
      ) : error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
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
                    <Text
                      style={[styles.relPillText, { color: colors.accent }]}
                    >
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

      {hasMore && !loading && (
        <TouchableOpacity
          style={styles.loadMoreBtn}
          onPress={onLoadMore}
          disabled={loadingMore}
        >
          {loadingMore ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.loadMoreText}>Load More Releases</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  tabContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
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
  errorCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    gap: spacing.sm,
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
