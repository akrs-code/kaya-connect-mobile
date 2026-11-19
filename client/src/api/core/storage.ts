/**
 * @file storage.ts
 * @description Cross-platform persistent token and session storage adapter.
 * Uses browser localStorage on web and encrypted SecureStore on native platforms.
 */

import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "kc_access_token";
const REFRESH_TOKEN_KEY = "kc_refresh_token";
const USER_CACHE_KEY = "kc_user_cache";

/** Used only by web runtimes without localStorage (for example SSR/tests). */
const memoryStore = new Map<string, string>();

/**
 * Storage adapter providing unified async get/set/remove methods.
 */
export const Storage = {
  /**
   * Retrieves an item by key from persistent storage.
   * @param key Storage key identifier
   */
  async getItem(key: string): Promise<string | null> {
    try {
      if (
        Platform.OS === "web" &&
        typeof window !== "undefined" &&
        window.localStorage
      ) {
        return window.localStorage.getItem(key);
      }
      if (Platform.OS === "web") return memoryStore.get(key) ?? null;
      return await SecureStore.getItemAsync(key);
    } catch {
      // Never fall back to an unprotected native store for credentials.
      return Platform.OS === "web" ? memoryStore.get(key) ?? null : null;
    }
  },

  /**
   * Stores a string item in persistent storage.
   * @param key Storage key identifier
   * @param value String value to store
   */
  async setItem(key: string, value: string): Promise<void> {
    try {
      if (
        Platform.OS === "web" &&
        typeof window !== "undefined" &&
        window.localStorage
      ) {
        window.localStorage.setItem(key, value);
      }
      if (Platform.OS === "web") {
        memoryStore.set(key, value);
        return;
      }
      await SecureStore.setItemAsync(key, value);
    } catch {
      if (Platform.OS === "web") memoryStore.set(key, value);
      else throw new Error("Secure device storage is unavailable.");
    }
  },

  /**
   * Removes an item by key from storage.
   * @param key Storage key identifier
   */
  async removeItem(key: string): Promise<void> {
    try {
      if (
        Platform.OS === "web" &&
        typeof window !== "undefined" &&
        window.localStorage
      ) {
        window.localStorage.removeItem(key);
      }
      if (Platform.OS === "web") {
        memoryStore.delete(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      if (Platform.OS === "web") memoryStore.delete(key);
      else throw new Error("Secure device storage is unavailable.");
    }
  },

  /**
   * Clears all authentication credentials from storage.
   */
  async clearAuth(): Promise<void> {
    await Promise.all([
      this.removeItem(ACCESS_TOKEN_KEY),
      this.removeItem(REFRESH_TOKEN_KEY),
      this.removeItem(USER_CACHE_KEY),
    ]);
  },

  getAccessToken(): Promise<string | null> {
    return this.getItem(ACCESS_TOKEN_KEY);
  },

  setAccessToken(token: string): Promise<void> {
    return this.setItem(ACCESS_TOKEN_KEY, token);
  },

  getRefreshToken(): Promise<string | null> {
    return this.getItem(REFRESH_TOKEN_KEY);
  },

  setRefreshToken(token: string): Promise<void> {
    return this.setItem(REFRESH_TOKEN_KEY, token);
  },

  getUserCache(): Promise<string | null> {
    return this.getItem(USER_CACHE_KEY);
  },

  setUserCache(userJson: string): Promise<void> {
    return this.setItem(USER_CACHE_KEY, userJson);
  },
};
