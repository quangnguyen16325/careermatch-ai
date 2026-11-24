import {
  getWorkspaceAccess,
  clearWorkspaceSession,
} from "../../features/auth/workspaceSession";

import { getApiUrl } from "./apiConfig";
import { ApiError, normalizeApiFailure } from "./apiError";

import type { ApiHttpMethod, ApiRequestOptions } from "./apiTypes";

type Fetcher = typeof fetch;

type ApiClientRequestOptions = Omit<ApiRequestOptions, "method"> & {
  accessToken?: string;
  fetcher?: Fetcher;
};

async function readResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  return null;
}

function getSessionError(
  status: "unauthenticated" | "forbidden" | "unavailable",
): ApiError {
  const statusCode =
    status === "unauthenticated" ? 401 : status === "forbidden" ? 403 : 503;

  return new ApiError(
    normalizeApiFailure(statusCode, {
      code:
        status === "forbidden"
          ? "FORBIDDEN"
          : status === "unauthenticated"
            ? "AUTHENTICATION_REQUIRED"
            : "SESSION_UNAVAILABLE",
    }),
  );
}

async function request<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
  fetcher: Fetcher = fetch,
  providedAccessToken?: string,
): Promise<T> {
  const { method = "GET", body, headers, signal, cache = "no-store" } = options;

  let accessToken = providedAccessToken;

  // Chỉ xác thực session nếu caller không truyền accessToken.
  if (!accessToken) {
    const session = await getWorkspaceAccess();

    if (session.status !== "authenticated") {
      if (session.status === "unauthenticated" && typeof window !== "undefined")
        window.dispatchEvent(new CustomEvent("workspace:session-expired"));
      throw getSessionError(session.status);
    }

    accessToken = session.accessToken;
  }

  const requestHeaders = new Headers(headers);

  requestHeaders.set("Authorization", `Bearer ${accessToken}`);

  requestHeaders.set("Accept", "application/json");

  let requestBody: BodyInit | undefined;

  if (body instanceof FormData) {
    // Browser tự thiết lập multipart boundary.
    requestBody = body;
  } else if (body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");

    requestBody = JSON.stringify(body);
  }

  let response: Response;

  try {
    response = await fetcher(getApiUrl(endpoint), {
      method,
      headers: requestHeaders,
      body: requestBody,
      signal,
      cache,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      normalizeApiFailure(0, {
        code: "NETWORK_ERROR",
        message: "Unable to connect to the server.",
      }),
    );
  }

  const responseBody = await readResponseBody(response);

  if (!response.ok) {
    if (response.status === 401) {
      clearWorkspaceSession();
      if (typeof window !== "undefined")
        window.dispatchEvent(new CustomEvent("workspace:session-expired"));
    }

    const failure = normalizeApiFailure(response.status, responseBody);

    const requestId = response.headers.get("X-Request-Id");

    throw new ApiError({
      ...failure,
      ...(requestId ? { requestId } : {}),
    });
  }

  return responseBody as T;
}

async function requestBlob(
  endpoint: string,
  signal?: AbortSignal,
  fetcher: Fetcher = fetch,
): Promise<Blob> {
  const session = await getWorkspaceAccess();

  if (session.status !== "authenticated") {
    if (session.status === "unauthenticated" && typeof window !== "undefined")
      window.dispatchEvent(new CustomEvent("workspace:session-expired"));
    throw getSessionError(session.status);
  }

  let response: Response;

  try {
    response = await fetcher(getApiUrl(endpoint), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
      },
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      normalizeApiFailure(0, {
        code: "NETWORK_ERROR",
      }),
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearWorkspaceSession();
      if (typeof window !== "undefined")
        window.dispatchEvent(new CustomEvent("workspace:session-expired"));
    }

    let body: unknown = null;

    try {
      body = await response.json();
    } catch {
      body = null;
    }

    throw new ApiError(normalizeApiFailure(response.status, body));
  }

  return response.blob();
}

const apiClient = {
  request<T>(
    method: ApiHttpMethod,
    endpoint: string,
    options: ApiClientRequestOptions = {},
  ) {
    const { accessToken, fetcher: customFetcher, ...requestOptions } = options;

    return request<T>(
      endpoint,
      {
        ...requestOptions,
        method,
      },
      customFetcher ?? fetch,
      accessToken,
    );
  },

  getBlob(endpoint: string, signal?: AbortSignal, fetcher?: Fetcher) {
    return requestBlob(endpoint, signal, fetcher);
  },

  get<T>(
    endpoint: string,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ) {
    return request<T>(endpoint, { ...options, method: "GET" }, fetcher);
  },

  post<T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ) {
    return request<T>(endpoint, { ...options, method: "POST", body }, fetcher);
  },

  put<T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ) {
    return request<T>(endpoint, { ...options, method: "PUT", body }, fetcher);
  },

  patch<T>(
    endpoint: string,
    body: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ) {
    return request<T>(endpoint, { ...options, method: "PATCH", body }, fetcher);
  },

  delete<T>(
    endpoint: string,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ) {
    return request<T>(endpoint, { ...options, method: "DELETE" }, fetcher);
  },
};

export { apiClient, request, requestBlob };
