import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { ChevronRight, Layers, Star } from 'lucide-react-native';
import { VN, VNDetail } from '../../api/vndb';
import { SafeImage } from '../SafeImage';
import { ScaleButton } from '../animations/ScaleButton';
import {
  formatRating,
  formatRelation,
  formatReleaseDate,
} from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

export interface RelatedTabProps {
  relations: NonNullable<VNDetail['relations']>;
  loading: boolean;
  onOpenRelatedVn: (vnId: string, vn: VN) => void;
}

export const RelatedTab: React.FC<RelatedTabProps> = ({
  relations,
  loading,
  onOpenRelatedVn,
}) => (
  <View style={styles.tabContent}>
    {loading ? (
      <ActivityIndicator
        size="small"
        color={colors.primary}
        style={{ marginTop: spacing.lg }}
      />
    ) : relations.length === 0 ? (
      <Text style={styles.emptyText}>No related visual novels found.</Text>
    ) : (
      relations.map((rel) => (
        <ScaleButton
          key={rel.id}
          style={styles.relatedCard}
          onPress={() =>
            onOpenRelatedVn(rel.id, {
              id: rel.id,
              title: rel.title,
              alttitle: rel.alttitle || null,
              released: rel.released,
              rating: rel.rating ?? null,
              image: rel.image || null,
              description: null,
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

const styles = StyleSheet.create({
  tabContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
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
});
