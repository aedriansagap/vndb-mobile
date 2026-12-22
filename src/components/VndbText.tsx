import React, { useEffect, useMemo, useState } from 'react';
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

const SUPPORTED_TAGS = new Set([
  'b',
  'i',
  'u',
  's',
  'code',
  'quote',
  'raw',
  'spoiler',
  'url',
]);

const TAG_TOKEN_REGEX =
  /\[(\/?)(b|i|u|s|code|quote|raw|spoiler|url)(?:=([^\]]*))?\]/gi;

const TAG_TYPE_MAP: Record<string, TokenType> = {
  b: 'bold',
  i: 'italic',
  u: 'underline',
  s: 'strike',
  code: 'code',
  quote: 'quote',
  spoiler: 'spoiler',
  url: 'url',
};

interface StackFrame {
  tagName: string;
  attr?: string;
  rawOpen: string;
  children: BBNode[];
}

/**
 * Stack-based VNDB BBCode parser that safely preserves nested formatting
 * inside [spoiler] and [url] blocks without leaking hidden spoiler text.
 */
export function parseVndbBBCode(input: string): BBNode[] {
  if (!input) return [];

  const root: BBNode[] = [];
  const stack: StackFrame[] = [];
  const currentChildren = () =>
    stack.length > 0 ? stack[stack.length - 1].children : root;

  const pushText = (value: string) => {
    if (!value) return;
    currentChildren().push({ type: 'text', content: value });
  };

  let cursor = 0;
  let inRaw = false;
  let rawStart = 0;

  const regex = new RegExp(TAG_TOKEN_REGEX.source, 'gi');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    const [fullMatch, slash, nameRaw, attrRaw] = match;
    const tagName = nameRaw.toLowerCase();
    const isClosing = slash === '/';

    if (!SUPPORTED_TAGS.has(tagName)) continue;

    // Inside [raw]...[/raw], treat everything verbatim until [/raw]
    if (inRaw) {
      if (isClosing && tagName === 'raw') {
        pushText(input.slice(rawStart, match.index));
        inRaw = false;
        cursor = match.index + fullMatch.length;
      }
      continue;
    }

    if (match.index > cursor) {
      pushText(input.slice(cursor, match.index));
    }

    if (!isClosing) {
      if (tagName === 'raw') {
        inRaw = true;
        rawStart = match.index + fullMatch.length;
        cursor = rawStart;
        continue;
      }

      // Limit nesting depth to avoid pathological inputs
      if (stack.length >= 6) {
        pushText(fullMatch);
      } else {
        stack.push({
          tagName,
          attr: attrRaw?.trim(),
          rawOpen: fullMatch,
          children: [],
        });
      }
    } else {
      // Find the closest matching open frame on the stack
      let matchIdx = -1;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tagName === tagName) {
          matchIdx = i;
          break;
        }
      }

      if (matchIdx === -1) {
        // Unmatched closing tag — drop stray tag marker cleanly
        cursor = match.index + fullMatch.length;
        continue;
      }

      // Auto-close any unclosed inner frames cleanly into their parent
      while (stack.length - 1 > matchIdx) {
        const unclosed = stack.pop()!;
        const parent = currentChildren();
        parent.push(frameToNode(unclosed));
      }

      const closed = stack.pop()!;
      currentChildren().push(frameToNode(closed));
    }

    cursor = match.index + fullMatch.length;
  }

  if (inRaw) {
    pushText(input.slice(rawStart));
  } else if (cursor < input.length) {
    pushText(input.slice(cursor));
  }

  // Flush any unclosed frames so spoilers remain safely wrapped even if [/spoiler] is missing
  while (stack.length > 0) {
    const unclosed = stack.pop()!;
    currentChildren().push(frameToNode(unclosed));
  }

  return root;
}

function flattenText(nodes: BBNode[]): string {
  return nodes
    .map((n) => (n.children ? flattenText(n.children) : n.content))
    .join('');
}

function frameToNode(frame: StackFrame): BBNode {
  if (frame.tagName === 'url') {
    const plain = flattenText(frame.children).trim();
    const href = frame.attr || plain;
    return {
      type: 'url',
      content: plain || href,
      href,
      children: frame.children.length > 0 ? frame.children : undefined,
    };
  }

  return {
    type: TAG_TYPE_MAP[frame.tagName] || 'text',
    content: flattenText(frame.children),
    children: frame.children,
  };
}

/**
 * Strips BBCode for single/two-line previews while safely redacting nested
 * [spoiler]...[/spoiler] blocks so spoilers never leak in spotlight synopses.
 */
export function stripBBCodePreview(text?: string | null): string {
  if (!text) return '';
  const ast = parseVndbBBCode(text.replace(/\r\n/g, '\n').trim());
  const renderPlain = (nodes: BBNode[]): string =>
    nodes
      .map((n) => {
        if (n.type === 'spoiler') return '[spoiler]';
        if (n.children && n.children.length > 0) return renderPlain(n.children);
        return n.content;
      })
      .join('');
  return renderPlain(ast).replace(/\s+/g, ' ').trim();
}

export type VndbLinkTarget = {
  type: 'vn' | 'character' | 'staff';
  id: string;
};

export function parseInternalVndbLink(rawHref?: string): VndbLinkTarget | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  const match = trimmed.match(
    /^(?:https?:\/\/(?:www\.)?vndb\.org)?\/([vcs]\d+)(?:[/?#].*)?$/i
  );
  if (!match) return null;
  const id = match[1].toLowerCase();
  if (id.startsWith('v')) return { type: 'vn', id };
  if (id.startsWith('c')) return { type: 'character', id };
  return { type: 'staff', id };
}

interface VndbTextProps {
  text?: string | null;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  fallback?: string;
  onNavigateVndbLink?: (target: VndbLinkTarget) => void;
}

export const VndbText: React.FC<VndbTextProps> = ({
  text,
  style,
  numberOfLines,
  fallback = 'No description available.',
  onNavigateVndbLink,
}) => {
  const [revealedSpoilers, setRevealedSpoilers] = useState<
    Record<string, boolean>
  >({});

  const normalized = useMemo(() => {
    if (!text) return '';
    return text.replace(/\r\n/g, '\n').trim();
  }, [text]);

  // Reset spoiler reveals whenever the underlying text changes
  useEffect(() => {
    setRevealedSpoilers({});
  }, [normalized]);

  const ast = useMemo(() => parseVndbBBCode(normalized), [normalized]);

  if (!normalized) {
    return <Text style={[styles.fallback, style]}>{fallback}</Text>;
  }

  const toggleSpoiler = (key: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openUrl = (rawHref?: string) => {
    if (!rawHref) return;
    if (onNavigateVndbLink) {
      const internal = parseInternalVndbLink(rawHref);
      if (internal) {
        onNavigateVndbLink(internal);
        return;
      }
    }

    let url = rawHref.trim();
    if (url.startsWith('//')) {
      url = `https:${url}`;
    } else if (url.startsWith('/')) {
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
              {node.children && node.children.length > 0
                ? renderNodes(node.children, key)
                : node.content}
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
          return <Text key={key}>{node.content}</Text>;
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
