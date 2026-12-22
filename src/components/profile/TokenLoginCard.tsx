import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { ExternalLink, Eye, EyeOff, Key } from 'lucide-react-native';
import { colors, spacing, borderRadius } from '../../theme/colors';

interface TokenLoginCardProps {
  tokenInput: string;
  onChangeToken: (value: string) => void;
  submitting: boolean;
  error: string | null;
  onSubmit: () => void;
}

export const TokenLoginCard: React.FC<TokenLoginCardProps> = ({
  tokenInput,
  onChangeToken,
  submitting,
  error,
  onSubmit,
}) => {
  const [showToken, setShowToken] = useState(false);

  return (
    <View style={styles.loginCard}>
      <View style={styles.keyIconCircle}>
        <Key color={colors.primary} size={28} />
      </View>
      <Text style={styles.loginTitle}>Connect Your VNDB Account</Text>
      <Text style={styles.loginSubtitle}>
        Sign in with a VNDB Personal Access Token to view your personal visual
        novel lists, rate titles, update statuses, and save notes.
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
          onChangeText={onChangeToken}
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
        style={[styles.loginButton, submitting && { opacity: 0.65 }]}
        onPress={onSubmit}
        disabled={submitting}
        activeOpacity={0.85}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={colors.text} />
        ) : (
          <Text style={styles.loginButtonText}>Sign In with Token</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.tokenTip}>
        Tip: Enable both listread and listwrite permissions to manage your list
        from the app.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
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
  errorText: {
    color: colors.error,
    fontSize: 13,
    marginBottom: spacing.md,
    textAlign: 'center',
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
});
