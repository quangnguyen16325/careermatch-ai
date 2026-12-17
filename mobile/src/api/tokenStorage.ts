export interface StoredTokens {
  accessToken: string | null;
  refreshToken: string | null;
}

export interface TokenStorageAdapter {
  getTokens(): Promise<StoredTokens>;
  saveTokens(accessToken: string, refreshToken: string): Promise<void>;
  clearTokens(): Promise<void>;
}

export function createMemoryTokenStorage(): TokenStorageAdapter {
  let state: StoredTokens = { accessToken: null, refreshToken: null };
  return {
    async getTokens() {
      return { ...state };
    },
    async saveTokens(accessToken: string, refreshToken: string) {
      state = { accessToken, refreshToken };
    },
    async clearTokens() {
      state = { accessToken: null, refreshToken: null };
    },
  };
}

export const defaultTokenStorage: TokenStorageAdapter = createMemoryTokenStorage();
