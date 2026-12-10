import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// SecureStore keys only permit alphanumeric characters, '.', '-', and '_' (no '@')
const SECURE_TOKEN_KEY = 'vndb_auth_token';
const LEGACY_ASYNC_TOKEN_KEY = '@vndb_auth_token';

async function canUseSecureStore(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function getStoredAuthToken(): Promise<string | null> {
  const useSecure = await canUseSecureStore();

  if (useSecure) {
    try {
      const secureToken = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
      if (secureToken) return secureToken;
    } catch {
      // Fall through to legacy migration check
    }

    // One-time migration from plaintext AsyncStorage into SecureStore
    try {
      const legacyToken = await AsyncStorage.getItem(LEGACY_ASYNC_TOKEN_KEY);
      if (legacyToken) {
        await SecureStore.setItemAsync(SECURE_TOKEN_KEY, legacyToken);
        await AsyncStorage.removeItem(LEGACY_ASYNC_TOKEN_KEY);
        return legacyToken;
      }
    } catch {
      // Ignore migration storage error
    }
    return null;
  }

  // Web fallback
  try {
    return await AsyncStorage.getItem(LEGACY_ASYNC_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredAuthToken(token: string): Promise<void> {
  const cleaned = token.trim();
  const useSecure = await canUseSecureStore();

  if (useSecure) {
    await SecureStore.setItemAsync(SECURE_TOKEN_KEY, cleaned);
    await AsyncStorage.removeItem(LEGACY_ASYNC_TOKEN_KEY).catch(() => {});
  } else {
    await AsyncStorage.setItem(LEGACY_ASYNC_TOKEN_KEY, cleaned);
  }
}

export async function clearStoredAuthToken(): Promise<void> {
  const useSecure = await canUseSecureStore();

  if (useSecure) {
    await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY).catch(() => {});
  }
  await AsyncStorage.removeItem(LEGACY_ASYNC_TOKEN_KEY).catch(() => {});
}
