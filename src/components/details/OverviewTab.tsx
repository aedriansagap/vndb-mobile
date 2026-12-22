import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import {
  ChevronRight,
  ExternalLink,
  Globe,
  Monitor,
  Quote as QuoteIcon,
  Star,
} from 'lucide-react-native';
import { ExtLink, Quote, VN, VNDetail, VNImage } from '../../api/vndb';
import { SafeImage } from '../SafeImage';
import { VndbLinkTarget, VndbText } from '../VndbText';
import { ScaleButton } from '../animations/ScaleButton';
import { hapticSelection } from '../../utils/haptics';
import {
  formatLanguage,
  formatLengthSummary,
  formatPlatform,
  formatProducerType,
  formatRating,
  formatRatingShort,
  formatReleaseYear,
} from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';
import { MyListCard, MyListCardProps } from './MyListCard';

export interface OverviewTabProps {
  vnId: string;
  detail: VNDetail | null;
  screenshots: VNImage[];
  quotes: Quote[];
  similarVNs: VN[];
  cleanExtLinks: ExtLink[];
  myListProps: MyListCardProps;
  onOpenVndbLink: (target: VndbLinkTarget) => void;
  onOpenScreenshot: (index: number) => void;
  onOpenDeveloper: (dev: { id: string; name: string }) => void;
  onOpenPlatform: (platform: string) => void;
  onOpenLanguage: (lang: string) => void;
  onOpenCharacter: (characterId: string) => void;
  onOpenSimilarVn: (vn: VN) => void;
  onOpenVndbPage: () => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  vnId,
  detail,
  screenshots,
  quotes,
  similarVNs,
  cleanExtLinks,
  myListProps,
  onOpenVndbLink,
  onOpenScreenshot,
  onOpenDeveloper,
  onOpenPlatform,
  onOpenLanguage,
  onOpenCharacter,
  onOpenSimilarVn,
  onOpenVndbPage,
}) => {
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [aliasesExpanded, setAliasesExpanded] = useState(false);
  const lengthInfo = formatLengthSummary(detail?.length, detail?.length_minutes);

  return (
    <View style={styles.tabContent}>
      {/* User List Management */}
      <MyListCard {...myListProps} />

      {/* Synopsis */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Synopsis</Text>
        <View style={styles.card}>
          <VndbText
            text={detail?.description}
            numberOfLines={synopsisExpanded ? undefined : 7}
            onNavigateVndbLink={onOpenVndbLink}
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
                  onOpenScreenshot(idx);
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
                    onPress={() => onOpenDeveloper(dev)}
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
                onPress={() => onOpenLanguage(detail.olang!)}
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
                    onPress={() => onOpenPlatform(plat)}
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
                    onPress={() => onOpenLanguage(lang)}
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
                        onOpenCharacter(q.character!.id);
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

      {/* Similar Visual Novels */}
      {similarVNs.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Similar Visual Novels</Text>
            <Text style={styles.sectionMeta}>Based on top tags</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.similarRow}
          >
            {similarVNs.map((item) => {
              const rating = formatRatingShort(item.rating);
              const year = formatReleaseYear(item.released);
              return (
                <ScaleButton
                  key={item.id}
                  style={styles.similarCard}
                  onPress={() => {
                    hapticSelection();
                    onOpenSimilarVn(item);
                  }}
                  accessibilityLabel={`Open similar visual novel ${item.title}`}
                >
                  <View style={styles.similarCoverWrap}>
                    <SafeImage
                      uri={item.image?.thumbnail || item.image?.url}
                      sexual={item.image?.sexual}
                      violence={item.image?.violence}
                      style={styles.similarCover}
                      compactBadge
                    />
                    {rating ? (
                      <View style={styles.similarRatingBadge}>
                        <Star color={colors.gold} fill={colors.gold} size={9} />
                        <Text style={styles.similarRatingText}>{rating}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.similarTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {year ? (
                    <Text style={styles.similarYear}>{year}</Text>
                  ) : null}
                </ScaleButton>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* External Links */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Links</Text>
        <View style={styles.extLinksWrap}>
          <TouchableOpacity
            style={[styles.extLinkBtn, styles.extLinkPrimary]}
            onPress={onOpenVndbPage}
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
};

const styles = StyleSheet.create({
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
  infoValueLink: {
    color: colors.primary,
    fontSize: 13.5,
    fontWeight: '700',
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
  similarRow: {
    gap: spacing.sm + 2,
    paddingRight: spacing.sm,
  },
  similarCard: {
    width: 112,
  },
  similarCoverWrap: {
    position: 'relative',
    width: 112,
    height: 152,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  similarCover: {
    width: '100%',
    height: '100%',
  },
  similarRatingBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(9, 9, 15, 0.82)',
    borderRadius: borderRadius.round,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  similarRatingText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: '800',
  },
  similarTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
    lineHeight: 16,
  },
  similarYear: {
    color: colors.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },
});
