import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { Query } from '@tanstack/react-query';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  setStoredAuthToken,
} from '../utils/tokenStorage';
import { shouldPersistQuery } from '../query/queryClient';

const mockStore = (
  SecureStore as unknown as { __store: Map<string, string> }
).__store;

describe('tokenStorage', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockStore.clear();
    await AsyncStorage.clear();
  });

  it('stores and retrieves tokens using SecureStore key without @', async () => {
    await setStoredAuthToken('  test-token-123  ');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'vndb_auth_token',
      'test-token-123'
    );
    expect(await getStoredAuthToken()).toBe('test-token-123');
  });

  it('migrates legacy AsyncStorage token into SecureStore and deletes legacy key', async () => {
    await AsyncStorage.setItem('@vndb_auth_token', 'legacy-secret');

    const token = await getStoredAuthToken();
    expect(token).toBe('legacy-secret');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'vndb_auth_token',
      'legacy-secret'
    );
    expect(await AsyncStorage.getItem('@vndb_auth_token')).toBeNull();
  });

  it('clears tokens from both SecureStore and legacy AsyncStorage', async () => {
    await setStoredAuthToken('secret-abc');
    await AsyncStorage.setItem('@vndb_auth_token', 'stale');

    await clearStoredAuthToken();
    expect(await getStoredAuthToken()).toBeNull();
    expect(await AsyncStorage.getItem('@vndb_auth_token')).toBeNull();
  });
});

describe('shouldPersistQuery offline policy', () => {
  const makeQuery = (queryKey: readonly unknown[], status: string) =>
    ({
      queryKey,
      state: { status },
    }) as unknown as Query;

  it('persists successful public VNDB queries', () => {
    expect(shouldPersistQuery(makeQuery(['vnDetail', 'v2016'], 'success'))).toBe(
      true
    );
    expect(
      shouldPersistQuery(makeQuery(['vnCategory', 'top_rated'], 'success'))
    ).toBe(true);
    expect(
      shouldPersistQuery(makeQuery(['vnCharacters', 'v2016'], 'success'))
    ).toBe(true);
  });

  it('excludes private user list queries, random quotes, and non-success queries', () => {
    expect(
      shouldPersistQuery(makeQuery(['userList', 'u1', null, 'lastmod'], 'success'))
    ).toBe(false);
    expect(
      shouldPersistQuery(makeQuery(['userListEntry', 'u1', 'v2016'], 'success'))
    ).toBe(false);
    expect(shouldPersistQuery(makeQuery(['randomQuote'], 'success'))).toBe(false);
    expect(shouldPersistQuery(makeQuery(['vnDetail', 'v2016'], 'pending'))).toBe(
      false
    );
    expect(shouldPersistQuery(makeQuery(['vnDetail', 'v2016'], 'error'))).toBe(
      false
    );
  });
});
