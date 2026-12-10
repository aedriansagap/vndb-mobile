import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AuthInfo,
  UserInfo,
  UserLabel,
  VndbApiError,
  fetchAuthInfo,
  fetchUserInfo,
  fetchUserLabels,
} from '../api/vndb';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  setStoredAuthToken,
} from '../utils/tokenStorage';

interface AuthContextValue {
  token: string | null;
  authInfo: AuthInfo | null;
  userInfo: UserInfo | null;
  labels: UserLabel[];
  isHydrated: boolean;
  isLoading: boolean;
  authError: string | null;
  canWriteList: boolean;
  listRevision: number;
  signIn: (rawToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshLabels: () => Promise<void>;
  bumpListRevision: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  token: null,
  authInfo: null,
  userInfo: null,
  labels: [],
  isHydrated: false,
  isLoading: true,
  authError: null,
  canWriteList: false,
  listRevision: 0,
  signIn: async () => {},
  signOut: async () => {},
  refreshProfile: async () => {},
  refreshLabels: async () => {},
  bumpListRevision: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [token, setToken] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<AuthInfo | null>(null);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [labels, setLabels] = useState<UserLabel[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [listRevision, setListRevision] = useState(0);

  const profileAbortRef = useRef<AbortController | null>(null);

  const loadAccountDetails = useCallback(
    async (activeToken: string, knownAuthInfo?: AuthInfo) => {
      profileAbortRef.current?.abort();
      const controller = new AbortController();
      profileAbortRef.current = controller;

      setIsLoading(true);
      setAuthError(null);

      try {
        const info =
          knownAuthInfo ??
          (await fetchAuthInfo(activeToken, controller.signal));
        if (controller.signal.aborted) return;

        setAuthInfo(info);

        const [uInfo, uLabels] = await Promise.all([
          fetchUserInfo(info.id, controller.signal).catch(() => null),
          fetchUserLabels(activeToken, info.id, controller.signal).catch(
            () => []
          ),
        ]);

        if (controller.signal.aborted) return;

        setUserInfo(uInfo);
        setLabels(uLabels.filter((l) => l.id !== 0));
      } catch (err: unknown) {
        if (controller.signal.aborted) return;

        // Only wipe credentials if VNDB explicitly rejects the token (HTTP 401).
        // Transient offline / 5xx / 429 errors keep the token so users are not logged out.
        if (err instanceof VndbApiError && err.isAuthError) {
          await clearStoredAuthToken();
          setToken(null);
          setAuthInfo(null);
          setUserInfo(null);
          setLabels([]);
          setAuthError('Your VNDB API token expired or was revoked. Please sign in again.');
        } else {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to reach VNDB. Check your connection and retry.';
          setAuthError(message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  // Hydrate token from SecureStore / legacy storage once on app launch
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await getStoredAuthToken();
        if (!active) return;
        setIsHydrated(true);
        if (stored) {
          setToken(stored);
          await loadAccountDetails(stored);
        } else {
          setIsLoading(false);
        }
      } catch {
        if (active) {
          setIsHydrated(true);
          setIsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
      profileAbortRef.current?.abort();
    };
  }, [loadAccountDetails]);

  const signIn = useCallback(
    async (rawToken: string) => {
      const cleaned = rawToken.trim();
      if (!cleaned) {
        throw new Error('Please enter a VNDB API token.');
      }

      setIsLoading(true);
      setAuthError(null);

      try {
        // Validate token once and reuse the returned AuthInfo (no duplicate fetchAuthInfo)
        const info = await fetchAuthInfo(cleaned);
        await setStoredAuthToken(cleaned);
        setToken(cleaned);
        await loadAccountDetails(cleaned, info);
      } catch (err: unknown) {
        setIsLoading(false);
        if (err instanceof VndbApiError && err.isAuthError) {
          const msg =
            'Invalid token. Generate a personal access token at vndb.org/u/tokens.';
          setAuthError(msg);
          throw new Error(msg);
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to verify token. Check your connection and try again.';
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    [loadAccountDetails]
  );

  const signOut = useCallback(async () => {
    profileAbortRef.current?.abort();
    await clearStoredAuthToken();
    setToken(null);
    setAuthInfo(null);
    setUserInfo(null);
    setLabels([]);
    setAuthError(null);
    setIsLoading(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    await loadAccountDetails(token);
  }, [token, loadAccountDetails]);

  const refreshLabels = useCallback(async () => {
    if (!token || !authInfo?.id) return;
    try {
      const updated = await fetchUserLabels(token, authInfo.id);
      setLabels(updated.filter((l) => l.id !== 0));
    } catch {
      // Keep current labels if transient failure occurs
    }
  }, [token, authInfo?.id]);

  const bumpListRevision = useCallback(() => {
    setListRevision((prev) => prev + 1);
  }, []);

  const canWriteList = Boolean(authInfo?.permissions?.includes('listwrite'));

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      authInfo,
      userInfo,
      labels,
      isHydrated,
      isLoading,
      authError,
      canWriteList,
      listRevision,
      signIn,
      signOut,
      refreshProfile,
      refreshLabels,
      bumpListRevision,
    }),
    [
      token,
      authInfo,
      userInfo,
      labels,
      isHydrated,
      isLoading,
      authError,
      canWriteList,
      listRevision,
      signIn,
      signOut,
      refreshProfile,
      refreshLabels,
      bumpListRevision,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
