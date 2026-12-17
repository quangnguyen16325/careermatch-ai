import { getApiBaseUrl } from "../config/env";
import { defaultTokenStorage, type TokenStorageAdapter } from "./tokenStorage";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  signal?: AbortSignal;
}

export class MobileApiClient {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private refreshPromise: Promise<boolean> | null = null;
  private onUnauthorizedListeners = new Set<() => void>();

  private storage: TokenStorageAdapter;

  constructor(
    private readonly baseUrlProvider: () => string = getApiBaseUrl,
    storage: TokenStorageAdapter = defaultTokenStorage,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.storage = storage;
  }

  setStorage(storage: TokenStorageAdapter): void {
    this.storage = storage;
  }

  onUnauthorized(listener: () => void): () => void {
    this.onUnauthorizedListeners.add(listener);
    return () => {
      this.onUnauthorizedListeners.delete(listener);
    };
  }

  async hydrateTokens(): Promise<{ accessToken: string | null; refreshToken: string | null }> {
    const tokens = await this.storage.getTokens();
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    return tokens;
  }

  async setTokens(accessToken: string, refreshToken: string): Promise<void> {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    await this.storage.saveTokens(accessToken, refreshToken);
  }

  async clearTokens(): Promise<void> {
    this.accessToken = null;
    this.refreshToken = null;
    await this.storage.clearTokens();
  }

  getRefreshToken(): string | null {
    return this.refreshToken;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? "GET";
    const requireAuth = options.auth !== false;

    const execute = async (): Promise<Response> => {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (requireAuth && this.accessToken) {
        headers.Authorization = `Bearer ${this.accessToken}`;
      }
      let payload: BodyInit | undefined;
      if (options.formData) {
        payload = options.formData;
      } else if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
        payload = JSON.stringify(options.body);
      }

      return this.fetchImpl(`${this.baseUrlProvider()}${path}`, {
        method,
        headers,
        body: payload,
        signal: options.signal,
      });
    };

    let response = await execute();

    if (response.status === 401 && requireAuth && this.refreshToken) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        response = await execute();
      } else {
        await this.clearTokens();
        this.onUnauthorizedListeners.forEach((listener) => listener());
      }
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { message: text };
      }
    }

    if (!response.ok) {
      const obj =
        parsed && typeof parsed === "object"
          ? (parsed as Record<string, unknown>)
          : {};
      const code =
        typeof obj.code === "string"
          ? obj.code
          : typeof obj.error_code === "string"
            ? obj.error_code
            : `HTTP_${response.status}`;
      const message =
        typeof obj.message === "string"
          ? obj.message
          : Array.isArray(obj.message)
            ? obj.message.join(", ")
            : `Request failed with status ${response.status}`;
      throw new ApiError(response.status, code, message);
    }

    return parsed as T;
  }

  private async tryRefresh(): Promise<boolean> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }
    this.refreshPromise = (async () => {
      if (!this.refreshToken) return false;
      try {
        const res = await this.fetchImpl(`${this.baseUrlProvider()}/auth/mobile/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ refreshToken: this.refreshToken }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as {
          accessToken?: string;
          refreshToken?: string;
        };
        if (!data.accessToken || !data.refreshToken) return false;
        await this.setTokens(data.accessToken, data.refreshToken);
        return true;
      } catch {
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();
    return this.refreshPromise;
  }

  get<T>(path: string, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  patch<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request<T>(path, { ...options, method: "PATCH", body });
  }

  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request<T>(path, { ...options, method: "PUT", body });
  }

  delete<T>(path: string, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request<T>(path, { ...options, method: "DELETE" });
  }
}

export const apiClient = new MobileApiClient();
