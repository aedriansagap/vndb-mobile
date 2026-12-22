import AsyncStorage from '@react-native-async-storage/async-storage';
import { Query, QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client';
import { DiscoverCategory, VndbApiError } from '../api/vndb';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const NON_PERSISTED_ROOT_KEYS = new Set([
  'userList',
  'userListEntry',
  'randomQuote',
]);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      // Must be >= persist maxAge so restored offline cache entries are not immediately GC'd
      gcTime: ONE_DAY_MS,
      networkMode: 'offlineFirst',
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof VndbApiError) {
          // Never retry client errors except 429 rate limits (already retried lightly in client)
          if (error.status >= 400 && error.status < 500 && !error.isRateLimited) {
            return false;
          }
        }
        return failureCount < 2;
      },
    },
  },
});

export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: '@vndb_query_cache_v1',
  throttleTime: 1000,
});

export function shouldPersistQuery(query: Query): boolean {
  if (query.state.status !== 'success') return false;
  const rootKey = query.queryKey[0];
  if (typeof rootKey === 'string' && NON_PERSISTED_ROOT_KEYS.has(rootKey)) {
    return false;
  }
  return true;
}

export const queryPersistOptions: PersistQueryClientProviderProps['persistOptions'] =
  {
    persister: asyncStoragePersister,
    maxAge: ONE_DAY_MS,
    buster: 'vndb-mobile-v1',
    dehydrateOptions: {
      shouldDehydrateQuery: shouldPersistQuery,
    },
  };

export async function clearOfflineQueryCache(): Promise<void> {
  await AsyncStorage.removeItem('@vndb_query_cache_v1');
  queryClient.removeQueries({
    predicate: (query) => shouldPersistQuery(query),
  });
}

export const queryKeys = {
  vnCategory: (category: DiscoverCategory) => ['vnCategory', category] as const,
  vnStats: () => ['vnStats'] as const,
  randomQuote: () => ['randomQuote'] as const,
  vnSearch: (params: {
    query: string;
    sort: string;
    platform: string | null;
    language: string | null;
    length: number | null;
    includeTagIds: string[];
    excludeTagIds: string[];
    minYear: number | null;
    maxYear: number | null;
    minRating: number | null;
    producerId: string | null;
    devStatus: number | null;
  }) => ['vnSearch', params] as const,
  characterSearch: (query: string) => ['characterSearch', query] as const,
  vnDetail: (vnId: string) => ['vnDetail', vnId] as const,
  vnCharacters: (vnId: string) => ['vnCharacters', vnId] as const,
  vnReleases: (vnId: string) => ['vnReleases', vnId] as const,
  vnQuotes: (vnId: string) => ['vnQuotes', vnId] as const,
  similarVNs: (vnId: string, tagKey: string) =>
    ['similarVNs', vnId, tagKey] as const,
  characterDetail: (charId: string) => ['characterDetail', charId] as const,
  staffDetail: (staffId: string) => ['staffDetail', staffId] as const,
  staffVNs: (staffId: string) => ['staffVNs', staffId] as const,
  staffCharacters: (staffId: string) => ['staffCharacters', staffId] as const,
  userList: (userId: string, labelId: number | null, sort: string) =>
    ['userList', userId, labelId, sort] as const,
  userListEntry: (userId: string, vnId: string) =>
    ['userListEntry', userId, vnId] as const,
};
