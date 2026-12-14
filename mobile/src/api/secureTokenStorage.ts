import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import {
  createMemoryTokenStorage,
  type TokenStorageAdapter,
} from "./tokenStorage";

const ACCESS_KEY = "careermatch_access_token";
const REFRESH_KEY = "careermatch_refresh_token";
const webFallback = createMemoryTokenStorage();

export const secureTokenStorage: TokenStorageAdapter = {
  async getTokens() {
    if (Platform.OS === "web") {
      return webFallback.getTokens();
    }
    const [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
    ]);
    return { accessToken, refreshToken };
  },

  async saveTokens(accessToken: string, refreshToken: string) {
    if (Platform.OS === "web") {
      return webFallback.saveTokens(accessToken, refreshToken);
    }
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    ]);
  },

  async clearTokens() {
    if (Platform.OS === "web") {
      return webFallback.clearTokens();
    }
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
    ]);
  },
};
