import React, { useMemo, useState } from 'react';
import { Text, Linking, StyleSheet, StyleProp, TextStyle } from 'react-native';
import { colors } from '../theme/colors';

type TokenType =
  | 'text'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'code'
  | 'quote'
  | 'url'
  | 'spoiler';

interface BBNode {
  type: TokenType;
  content: string;
  href?: string;
  children?: BBNode[];
}

const TAG_REGEX =
  /\[(b|i|u|s|code|quote|raw|spoiler|url(?:=[^\]]+)?)\]([\s\S]*?)\[\/(b|i|u|s|code|quote|raw|spoiler|url)\]/gi;

function parseVndbBBCode(input: string, depth = 0): BBNode[] {
  if (!input) return [];
  if (depth > 4) {
    return [{ type: 'text', content: input.replace(/\[\/?[a-z]+(?:=[^\]]+)?\]/gi, '') }];
  }

  const nodes: BBNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(TAG_REGEX.source, 'gi');

  while ((match = regex.exec(input)) !== null) {
    const [fullMatch, openTagRaw, innerContent, closeTagRaw] = match;
    const openName = openTagRaw.split('=')[0].toLowerCase();
    const closeName = closeTagRaw.toLowerCase();

    if (openName !== closeName) {
      continue;
    }

    if (match.index > lastIndex) {
      nodes.push({
        type: 'text',
        content: input.slice(lastIndex, match.index),
      });
    }

    if (openName === 'raw') {
      nodes.push({ type: 'text', content: innerContent });
    } else if (openName === 'url') {
      const eqIdx = openTagRaw.indexOf('=');
      const href = eqIdx !== -1 ? openTagRaw.slice(eqIdx + 1).trim() : innerContent.trim();
      const label = innerContent.trim() || href;
      nodes.push({
        type: 'url',
        content: label,
        href,
      });
    } else if (openName === 'spoiler') {
      nodes.push({
        type: 'spoiler',
        content: innerContent,
        children: parseVndbBBCode(innerContent, depth + 1),
      });
    } else {
      const typeMap: Record<string, TokenType> = {
        b: 'bold',
        i: 'italic',
        u: 'underline',
        s: 'strike',
        code: 'code',
        quote: 'quote',
      };
      nodes.push({
        type: typeMap[openName] || 'text',
        content: innerContent,
        children: parseVndbBBCode(innerContent, depth + 1),
      });
    }

    lastIndex = match.index + fullMatch.length;
  }

  if (lastIndex < input.length) {
    nodes.push({
      type: 'text',
      content: input.slice(lastIndex),
    });
  }

  return nodes;
}

interface VndbTextProps {
  text?: string | null;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  fallback?: string;
}

export const VndbText: React.FC<VndbTextProps> = ({
  text,
  style,
  numberOfLines,
  fallback = 'No description available.',
}) => {
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  const normalized = useMemo(() => {
    if (!text) return '';
    return text.replace(/\r\n/g, '\n').trim();
  }, [text]);

  const ast = useMemo(() => parseVndbBBCode(normalized), [normalized]);

  if (!normalized) {
    return <Text style={[styles.fallback, style]}>{fallback}</Text>;
  }

  const toggleSpoiler = (key: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openUrl = (rawHref?: string) => {
    if (!rawHref) return;
    let url = rawHref;
    if (url.startsWith('/')) {
      url = `https://vndb.org${url}`;
    } else if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    Linking.openURL(url).catch(() => {});
  };

  const renderNodes = (nodes: BBNode[], prefix: string): React.ReactNode =>
    nodes.map((node, idx) => {
      const key = `${prefix}-${idx}`;
      switch (node.type) {
        case 'bold':
          return (
            <Text key={key} style={styles.bold}>
              {node.children ? renderNodes(node.children, key) : node.content}
            </Text>
          );
        case 'italic':
          return (
            <Text key={key} style={styles.italic}>
              {node.children ? renderNodes(node.children, key) : node.content}
            </Text>
          );
        case 'underline':
          return (
            <Text key={key} style={styles.underline}>
              {node.children ? renderNodes(node.children, key) : node.content}
            </Text>
          );
        case 'strike':
          return (
            <Text key={key} style={styles.strike}>
              {node.children ? renderNodes(node.children, key) : node.content}
            </Text>
          );
        case 'code':
          return (
            <Text key={key} style={styles.code}>
              {node.content}
            </Text>
          );
        case 'quote':
          return (
            <Text key={key} style={styles.quote}>
              “{node.children ? renderNodes(node.children, key) : node.content}”
            </Text>
          );
        case 'url':
          return (
            <Text
              key={key}
              style={styles.link}
              onPress={() => openUrl(node.href)}
            >
              {node.content}
            </Text>
          );
        case 'spoiler': {
          const isOpen = !!revealedSpoilers[key];
          return (
            <Text
              key={key}
              style={isOpen ? styles.spoilerRevealed : styles.spoilerHidden}
              onPress={() => toggleSpoiler(key)}
            >
              {isOpen
                ? node.children
                  ? renderNodes(node.children, key)
                  : node.content
                : ' [Spoiler — tap to reveal] '}
            </Text>
          );
        }
        case 'text':
        default:
          return (
            <Text key={key}>
              {node.content.replace(/\[\/?(?:b|i|u|s|url|spoiler|quote|code|raw)[^\]]*\]/gi, '')}
            </Text>
          );
      }
    });

  return (
    <Text style={[styles.base, style]} numberOfLines={numberOfLines}>
      {renderNodes(ast, 'root')}
    </Text>
  );
};

const styles = StyleSheet.create({
  base: {
    color: colors.textSecondary,
    fontSize: 14.5,
    lineHeight: 23,
  },
  fallback: {
    color: colors.textMuted,
    fontSize: 14,
    fontStyle: 'italic',
  },
  bold: {
    fontWeight: '700',
    color: colors.text,
  },
  italic: {
    fontStyle: 'italic',
  },
  underline: {
    textDecorationLine: 'underline',
  },
  strike: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  code: {
    fontFamily: 'monospace',
    backgroundColor: colors.surfaceElevated,
    color: colors.secondary,
  },
  quote: {
    fontStyle: 'italic',
    color: colors.textMuted,
  },
  link: {
    color: colors.secondary,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  spoilerHidden: {
    backgroundColor: colors.surfaceLight,
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  spoilerRevealed: {
    backgroundColor: colors.primaryMuted,
    color: colors.text,
  },
});
