import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VN } from '../api/vndb';

export interface BookmarkedVN {
  id: string;
  title: string;
  alttitle: string | null;
  released?: string | null;
  length?: number | null;
  length_minutes?: number | null;
  rating: number | null;
  developers?: VN['developers'];
  image: VN['image'];
  savedAt: number;
}

interface BookmarksContextValue {
  bookmarks: BookmarkedVN[];
  isBookmarked: (vnId: string) => boolean;
  toggleBookmark: (vn: Pick<VN, 'id' | 'title' | 'alttitle' | 'released' | 'length' | 'length_minutes' | 'rating' | 'developers' | 'image'>) => boolean;
  removeBookmark: (vnId: string) => void;
  clearBookmarks: () => void;
}

const BOOKMARKS_KEY = '@vndb_local_bookmarks_v1';

const BookmarksContext = createContext<BookmarksContextValue>({
  bookmarks: [],
  isBookmarked: () => false,
  toggleBookmark: () => false,
  removeBookmark: () => {},
  clearBookmarks: () => {},
});

export const BookmarksProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [bookmarks, setBookmarks] = useState<BookmarkedVN[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
        if (!mounted) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setBookmarks(
              parsed.filter(
                (item): item is BookmarkedVN =>
                  Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
              )
            );
          }
        }
      } catch {
        // Ignore storage read error
      } finally {
        if (mounted) setHydrated(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks)).catch(
      () => {}
    );
  }, [bookmarks, hydrated]);

  const bookmarkIdSet = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks]
  );

  const isBookmarked = useCallback(
    (vnId: string) => bookmarkIdSet.has(vnId),
    [bookmarkIdSet]
  );

  const toggleBookmark = useCallback(
    (
      vn: Pick<
        VN,
        | 'id'
        | 'title'
        | 'alttitle'
        | 'released'
        | 'length'
        | 'length_minutes'
        | 'rating'
        | 'developers'
        | 'image'
      >
    ): boolean => {
      const exists = bookmarkIdSet.has(vn.id);
      if (exists) {
        setBookmarks((prev) => prev.filter((item) => item.id !== vn.id));
        return false;
      }

      const snapshot: BookmarkedVN = {
        id: vn.id,
        title: vn.title,
        alttitle: vn.alttitle ?? null,
        released: vn.released ?? null,
        length: vn.length ?? null,
        length_minutes: vn.length_minutes ?? null,
        rating: vn.rating ?? null,
        developers: vn.developers?.slice(0, 2),
        image: vn.image ?? null,
        savedAt: Date.now(),
      };
      setBookmarks((prev) => [
        snapshot,
        ...prev.filter((item) => item.id !== vn.id),
      ]);
      return true;
    },
    [bookmarkIdSet]
  );

  const removeBookmark = useCallback((vnId: string) => {
    setBookmarks((prev) => prev.filter((item) => item.id !== vnId));
  }, []);

  const clearBookmarks = useCallback(() => {
    setBookmarks([]);
  }, []);

  const value = useMemo<BookmarksContextValue>(
    () => ({
      bookmarks,
      isBookmarked,
      toggleBookmark,
      removeBookmark,
      clearBookmarks,
    }),
    [bookmarks, isBookmarked, toggleBookmark, removeBookmark, clearBookmarks]
  );

  return (
    <BookmarksContext.Provider value={value}>
      {children}
    </BookmarksContext.Provider>
  );
};

export const useBookmarks = () => useContext(BookmarksContext);
