import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  BookmarksProvider,
  useBookmarks,
  type BookmarkedVN,
} from '../context/BookmarksContext';

const BOOKMARKS_KEY = '@vndb_local_bookmarks_v1';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BookmarksProvider>{children}</BookmarksProvider>
);

const sampleVn = {
  id: 'v2002',
  title: 'Steins;Gate',
  alttitle: 'シュタインズ・ゲート',
  released: '2009-10-15',
  length: 4,
  length_minutes: 1850,
  rating: 90.2,
  developers: [
    { id: 'p1', name: '5pb.' },
    { id: 'p2', name: 'Nitroplus' },
    { id: 'p3', name: 'Extra Studio' },
  ],
  image: {
    id: 'cv2002',
    url: 'https://t.vndb.org/cv/02/2002.jpg',
    sexual: 0,
    violence: 0,
  },
};

const secondVn = {
  id: 'v11',
  title: 'Fate/stay night',
  alttitle: null,
  released: '2004-01-30',
  length: 5,
  length_minutes: 3600,
  rating: 86.4,
  developers: [{ id: 'p10', name: 'TYPE-MOON' }],
  image: null,
};

describe('BookmarksContext', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('hydrates valid bookmarks from AsyncStorage and filters malformed entries', async () => {
    const stored: unknown[] = [
      {
        id: 'v17',
        title: 'Ever17',
        alttitle: null,
        rating: 85.1,
        image: null,
        savedAt: 1700000000000,
      },
      { bad: true },
      null,
    ];
    await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(stored));

    const { result } = await renderHook(() => useBookmarks(), { wrapper });

    await waitFor(() => {
      expect(result.current.bookmarks).toHaveLength(1);
    });
    expect(result.current.bookmarks[0].id).toBe('v17');
    expect(result.current.isBookmarked('v17')).toBe(true);
    expect(result.current.isBookmarked('v2002')).toBe(false);
  });

  it('toggles bookmarks on and off and persists changes to AsyncStorage', async () => {
    const { result } = await renderHook(() => useBookmarks(), { wrapper });

    let added = false;
    await act(async () => {
      added = result.current.toggleBookmark(sampleVn);
    });

    expect(added).toBe(true);
    expect(result.current.isBookmarked('v2002')).toBe(true);
    expect(result.current.bookmarks).toHaveLength(1);
    // Caps stored developers snapshot to at most 2
    expect(result.current.bookmarks[0].developers).toHaveLength(2);

    await waitFor(async () => {
      const persisted = JSON.parse(
        (await AsyncStorage.getItem(BOOKMARKS_KEY)) ?? '[]'
      ) as BookmarkedVN[];
      expect(persisted.map((item) => item.id)).toEqual(['v2002']);
    });

    let stillBookmarked = true;
    await act(async () => {
      stillBookmarked = result.current.toggleBookmark(sampleVn);
    });

    expect(stillBookmarked).toBe(false);
    expect(result.current.isBookmarked('v2002')).toBe(false);
    expect(result.current.bookmarks).toHaveLength(0);

    await waitFor(async () => {
      const persisted = JSON.parse(
        (await AsyncStorage.getItem(BOOKMARKS_KEY)) ?? '[]'
      ) as BookmarkedVN[];
      expect(persisted).toEqual([]);
    });
  });

  it('supports removeBookmark and clearBookmarks', async () => {
    const { result } = await renderHook(() => useBookmarks(), { wrapper });

    await act(async () => {
      result.current.toggleBookmark(sampleVn);
    });
    await act(async () => {
      result.current.toggleBookmark(secondVn);
    });

    expect(result.current.bookmarks.map((b) => b.id)).toEqual(['v11', 'v2002']);

    await act(async () => {
      result.current.removeBookmark('v11');
    });
    expect(result.current.bookmarks.map((b) => b.id)).toEqual(['v2002']);

    await act(async () => {
      result.current.clearBookmarks();
    });
    expect(result.current.bookmarks).toEqual([]);

    await waitFor(async () => {
      expect(await AsyncStorage.getItem(BOOKMARKS_KEY)).toBe('[]');
    });
  });
});
