import { QueryClient } from '@tanstack/react-query';
import { DiscoverCategory, VndbApiError } from '../api/vndb';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 30 * 60 * 1000, // 30 minutes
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
    tagId: string | null;
    producerId: string | null;
    devStatus: number | null;
  }) => ['vnSearch', params] as const,
  characterSearch: (query: string) => ['characterSearch', query] as const,
  vnDetail: (vnId: string) => ['vnDetail', vnId] as const,
  vnCharacters: (vnId: string) => ['vnCharacters', vnId] as const,
  vnReleases: (vnId: string) => ['vnReleases', vnId] as const,
  vnQuotes: (vnId: string) => ['vnQuotes', vnId] as const,
  characterDetail: (charId: string) => ['characterDetail', charId] as const,
  userList: (userId: string, labelId: number | null, sort: string) =>
    ['userList', userId, labelId, sort] as const,
  userListEntry: (userId: string, vnId: string) =>
    ['userListEntry', userId, vnId] as const,
};
