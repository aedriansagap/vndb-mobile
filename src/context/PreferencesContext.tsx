import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SpoilerLevel = 0 | 1 | 2;

interface StoredPrefs {
  blurNsfw: boolean;
  defaultSpoilerLevel: SpoilerLevel;
}

interface PreferencesContextValue {
  blurNsfw: boolean;
  setBlurNsfw: (value: boolean) => void;
  toggleBlurNsfw: () => void;
  defaultSpoilerLevel: SpoilerLevel;
  setDefaultSpoilerLevel: (level: SpoilerLevel) => void;
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
}

const PREFS_KEY = '@vndb_preferences_v1';
const RECENT_SEARCHES_KEY = '@vndb_recent_searches_v1';

const PreferencesContext = createContext<PreferencesContextValue>({
  blurNsfw: true,
  setBlurNsfw: () => {},
  toggleBlurNsfw: () => {},
  defaultSpoilerLevel: 0,
  setDefaultSpoilerLevel: () => {},
  recentSearches: [],
  addRecentSearch: () => {},
  removeRecentSearch: () => {},
  clearRecentSearches: () => {},
});

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [prefs, setPrefs] = useState<StoredPrefs>({
    blurNsfw: true,
    defaultSpoilerLevel: 0,
  });
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [rawPrefs, rawRecent] = await Promise.all([
          AsyncStorage.getItem(PREFS_KEY),
          AsyncStorage.getItem(RECENT_SEARCHES_KEY),
        ]);
        if (!mounted) return;
        if (rawPrefs) {
          const parsed = JSON.parse(rawPrefs);
          setPrefs((prev) => ({
            blurNsfw:
              typeof parsed.blurNsfw === 'boolean'
                ? parsed.blurNsfw
                : prev.blurNsfw,
            defaultSpoilerLevel: [0, 1, 2].includes(parsed.defaultSpoilerLevel)
              ? parsed.defaultSpoilerLevel
              : prev.defaultSpoilerLevel,
          }));
        }
        if (rawRecent) {
          const parsedRecent = JSON.parse(rawRecent);
          if (Array.isArray(parsedRecent)) {
            setRecentSearches(
              parsedRecent.filter((s): s is string => typeof s === 'string')
            );
          }
        }
      } catch {
        // Ignore storage read errors and fall back to defaults
      } finally {
        if (mounted) setHydrated(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Persist prefs outside state updaters (StrictMode-safe, avoids stale sibling closures)
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs)).catch(() => {});
  }, [prefs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify(recentSearches)
    ).catch(() => {});
  }, [recentSearches, hydrated]);

  const setBlurNsfw = useCallback((value: boolean) => {
    setPrefs((prev) =>
      prev.blurNsfw === value ? prev : { ...prev, blurNsfw: value }
    );
  }, []);

  const toggleBlurNsfw = useCallback(() => {
    setPrefs((prev) => ({ ...prev, blurNsfw: !prev.blurNsfw }));
  }, []);

  const setDefaultSpoilerLevel = useCallback((level: SpoilerLevel) => {
    setPrefs((prev) =>
      prev.defaultSpoilerLevel === level
        ? prev
        : { ...prev, defaultSpoilerLevel: level }
    );
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter(
        (item) => item.toLowerCase() !== clean.toLowerCase()
      );
      return [clean, ...filtered].slice(0, 8);
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => prev.filter((item) => item !== term));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      blurNsfw: prefs.blurNsfw,
      setBlurNsfw,
      toggleBlurNsfw,
      defaultSpoilerLevel: prefs.defaultSpoilerLevel,
      setDefaultSpoilerLevel,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
    }),
    [
      prefs.blurNsfw,
      prefs.defaultSpoilerLevel,
      setBlurNsfw,
      toggleBlurNsfw,
      setDefaultSpoilerLevel,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => useContext(PreferencesContext);
