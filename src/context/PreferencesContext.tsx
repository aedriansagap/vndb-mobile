import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SpoilerLevel = 0 | 1 | 2;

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
  const [blurNsfw, setBlurNsfwState] = useState(true);
  const [defaultSpoilerLevel, setDefaultSpoilerLevelState] =
    useState<SpoilerLevel>(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [rawPrefs, rawRecent] = await Promise.all([
          AsyncStorage.getItem(PREFS_KEY),
          AsyncStorage.getItem(RECENT_SEARCHES_KEY),
        ]);
        if (rawPrefs) {
          const parsed = JSON.parse(rawPrefs);
          if (typeof parsed.blurNsfw === 'boolean') {
            setBlurNsfwState(parsed.blurNsfw);
          }
          if ([0, 1, 2].includes(parsed.defaultSpoilerLevel)) {
            setDefaultSpoilerLevelState(parsed.defaultSpoilerLevel);
          }
        }
        if (rawRecent) {
          const parsedRecent = JSON.parse(rawRecent);
          if (Array.isArray(parsedRecent)) {
            setRecentSearches(parsedRecent.filter((s) => typeof s === 'string'));
          }
        }
      } catch {
        // Ignore storage read errors and fall back to defaults
      }
    })();
  }, []);

  const persistPrefs = useCallback(
    async (nextBlur: boolean, nextSpoiler: SpoilerLevel) => {
      try {
        await AsyncStorage.setItem(
          PREFS_KEY,
          JSON.stringify({
            blurNsfw: nextBlur,
            defaultSpoilerLevel: nextSpoiler,
          })
        );
      } catch {
        // Ignore storage write errors
      }
    },
    []
  );

  const setBlurNsfw = useCallback(
    (value: boolean) => {
      setBlurNsfwState(value);
      persistPrefs(value, defaultSpoilerLevel);
    },
    [defaultSpoilerLevel, persistPrefs]
  );

  const toggleBlurNsfw = useCallback(() => {
    setBlurNsfwState((prev) => {
      const next = !prev;
      persistPrefs(next, defaultSpoilerLevel);
      return next;
    });
  }, [defaultSpoilerLevel, persistPrefs]);

  const setDefaultSpoilerLevel = useCallback(
    (level: SpoilerLevel) => {
      setDefaultSpoilerLevelState(level);
      persistPrefs(blurNsfw, level);
    },
    [blurNsfw, persistPrefs]
  );

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter(
        (item) => item.toLowerCase() !== clean.toLowerCase()
      );
      const next = [clean, ...filtered].slice(0, 8);
      AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    AsyncStorage.removeItem(RECENT_SEARCHES_KEY).catch(() => {});
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        blurNsfw,
        setBlurNsfw,
        toggleBlurNsfw,
        defaultSpoilerLevel,
        setDefaultSpoilerLevel,
        recentSearches,
        addRecentSearch,
        removeRecentSearch,
        clearRecentSearches,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => useContext(PreferencesContext);
