import { LinkingOptions, getStateFromPath as defaultGetStateFromPath } from '@react-navigation/native';
import { RootStackParamList } from './types';

export type DeepLinkTarget =
  | { screen: 'Details'; params: { vnId: string } }
  | { screen: 'CharacterDetails'; params: { characterId: string } }
  | { screen: 'StaffDetails'; params: { staffId: string } };

/**
 * Parses VNDB paths (e.g. "v2002", "/v2002?tab=1", "c42", "s61") into typed stack targets.
 */
export function parseVndbDeepLinkPath(rawPath: string): DeepLinkTarget | null {
  const cleaned = rawPath
    .trim()
    .replace(/^vndbmobile:\/\//i, '')
    .replace(/^https?:\/\/(?:www\.)?vndb\.org/i, '')
    .split(/[?#]/)[0]
    .replace(/^\/+/, '');

  const match = cleaned.match(/^([vcs])(\d+)(?:\/.*)?$/i);
  if (!match) return null;

  const prefix = match[1].toLowerCase();
  const id = `${prefix}${match[2]}`;

  if (prefix === 'v') {
    return { screen: 'Details', params: { vnId: id } };
  }
  if (prefix === 'c') {
    return { screen: 'CharacterDetails', params: { characterId: id } };
  }
  return { screen: 'StaffDetails', params: { staffId: id } };
}

export const navigationLinking: LinkingOptions<RootStackParamList> = {
  prefixes: ['vndbmobile://', 'https://vndb.org', 'https://www.vndb.org'],
  config: {
    screens: {
      Main: {
        screens: {
          HomeTab: '',
          SearchTab: 'search',
          ProfileTab: 'profile',
        },
      },
      Details: 'v/:vnId',
      CharacterDetails: 'c/:characterId',
      StaffDetails: 's/:staffId',
    },
  },
  getStateFromPath(path, options) {
    const target = parseVndbDeepLinkPath(path);
    if (target) {
      return {
        routes: [
          { name: 'Main' },
          { name: target.screen, params: target.params },
        ],
      };
    }
    return defaultGetStateFromPath(path, options);
  },
};
