import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Character } from '../../api/vndb';
import { SafeImage } from '../SafeImage';
import { ScaleButton } from '../animations/ScaleButton';
import { formatCharacterRole } from '../../utils/vndbFormatters';
import { colors, spacing, borderRadius } from '../../theme/colors';

interface CharacterResultCardProps {
  character: Character;
  defaultSpoilerLevel: number;
  onPress: (character: Character) => void;
}

export const CharacterResultCard: React.FC<CharacterResultCardProps> = React.memo(
  ({ character, defaultSpoilerLevel, onPress }) => {
    // Respect user's spoiler threshold when previewing character VN appearances
    const firstVn = (character.vns || []).find(
      (v) => v.spoiler <= defaultSpoilerLevel
    );
    const roleInfo = firstVn ? formatCharacterRole(firstVn.role) : null;

    return (
      <ScaleButton
        style={styles.charRowCard}
        onPress={() => onPress(character)}
      >
        <SafeImage
          uri={character.image?.url}
          sexual={character.image?.sexual}
          violence={character.image?.violence}
          style={styles.charAvatar}
          compactBadge
        />
        <View style={styles.charRowBody}>
          <Text style={styles.charName} numberOfLines={1}>
            {character.name}
          </Text>
          {character.original ? (
            <Text style={styles.charOriginal} numberOfLines={1}>
              {character.original}
            </Text>
          ) : null}
          {firstVn ? (
            <View style={styles.charVnRow}>
              <Text style={styles.charVnTitle} numberOfLines={1}>
                {firstVn.title}
              </Text>
              {roleInfo ? (
                <View style={styles.charRolePill}>
                  <Text style={styles.charRoleText}>{roleInfo.label}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScaleButton>
    );
  }
);

const styles = StyleSheet.create({
  charRowCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  charAvatar: {
    width: 68,
    height: 86,
  },
  charRowBody: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  charName: {
    color: colors.text,
    fontSize: 15.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  charOriginal: {
    color: colors.textMuted,
    fontSize: 12.5,
    marginBottom: 6,
  },
  charVnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  charVnTitle: {
    flex: 1,
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '600',
  },
  charRolePill: {
    backgroundColor: colors.accentMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: borderRadius.xs,
  },
  charRoleText: {
    color: colors.accent,
    fontSize: 10.5,
    fontWeight: '700',
  },
});
