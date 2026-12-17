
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

/**
 * Read JSON response body safely.
 */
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

/**
 * Create a standardized session error.
 */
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

/**
 * Notify the application when the workspace session expires.
 */
function dispatchSessionExpired(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("workspace:session-expired"));
  }
}

/**
 * Handle authentication failures from the API.
 */
function handleUnauthorized(): void {
  clearWorkspaceSession();
  dispatchSessionExpired();
}

/**
 * Resolve access token.
 *
 * If a token is provided explicitly, do not resolve workspace session again.
 */
async function resolveAccessToken(
  providedAccessToken?: string,
): Promise<string> {
  if (providedAccessToken) {
    return providedAccessToken;
  }

  const session = await getWorkspaceAccess();

  if (session.status !== "authenticated") {
    if (session.status === "unauthenticated") {
      dispatchSessionExpired();
    }

    throw getSessionError(session.status);
  }

  return session.accessToken;
}

/**
 * Convert network errors into standardized API errors.
 */
function getNetworkError(error: unknown): Error {
  if (error instanceof DOMException && error.name === "AbortError") {
    return error;
  }

  return new ApiError(
    normalizeApiFailure(0, {
      code: "NETWORK_ERROR",
      message: "Unable to connect to the server.",
    }),
  );
}

/**
 * Build request headers and body.
 */
function prepareRequest(
  body: unknown,
  headers?: HeadersInit,
): {
  headers: Headers;
  body?: BodyInit;
} {
  const requestHeaders = new Headers(headers);

  requestHeaders.set("Accept", "application/json");

  let requestBody: BodyInit | undefined;

  if (body instanceof FormData) {
    // Browser automatically sets multipart/form-data boundary.
    requestBody = body;
  } else if (body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
    requestBody = JSON.stringify(body);
  }

  return {
    headers: requestHeaders,
    body: requestBody,
  };
}

/**
 * Handle unsuccessful API responses.
 */
async function handleApiError(response: Response): Promise<never> {
  if (response.status === 401) {
    handleUnauthorized();
  }

  const responseBody = await readResponseBody(response);

  const failure = normalizeApiFailure(response.status, responseBody);

  const requestId = response.headers.get("X-Request-Id");

  throw new ApiError({
    ...failure,
    ...(requestId ? { requestId } : {}),
  });
}

/**
 * Main API request implementation.
 */
async function request<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
  fetcher: Fetcher = fetch,
  providedAccessToken?: string,
): Promise<T> {
  const {
    method = "GET",
    body,
    headers,
    signal,
    cache = "no-store",
  } = options;

  // Resolve token only when caller does not provide one.
  const accessToken = await resolveAccessToken(providedAccessToken);

  const preparedRequest = prepareRequest(body, headers);

  preparedRequest.headers.set(
    "Authorization",
    `Bearer ${accessToken}`,
  );

  let response: Response;

  try {
    response = await fetcher(getApiUrl(endpoint), {
      method,
      headers: preparedRequest.headers,
      body: preparedRequest.body,
      signal,
      cache,
    });
  } catch (error) {
    throw getNetworkError(error);
  }

  if (!response.ok) {
    await handleApiError(response);
  }

  return (await readResponseBody(response)) as T;
}

/**
 * Download a file as Blob.
 */
async function requestBlob(
  endpoint: string,
  signal?: AbortSignal,
  fetcher: Fetcher = fetch,
): Promise<Blob> {
  const accessToken = await resolveAccessToken();

  let response: Response;

  try {
    response = await fetcher(getApiUrl(endpoint), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "*/*",
      },
      cache: "no-store",
      signal,
    });
  } catch (error) {
    throw getNetworkError(error);
  }

  if (!response.ok) {
    if (response.status === 401) {
      handleUnauthorized();
    }

    let responseBody: unknown = null;

    try {
      responseBody = await response.json();
    } catch {
      responseBody = null;
    }

    const failure = normalizeApiFailure(
      response.status,
      responseBody,
    );

    const requestId = response.headers.get("X-Request-Id");

    throw new ApiError({
      ...failure,
      ...(requestId ? { requestId } : {}),
    });
  }

  return response.blob();
}

/**
 * Shared API client.
 */
const apiClient = {
  /**
   * Generic request with optional explicit access token.
   */
  request<T>(
    method: ApiHttpMethod,
    endpoint: string,
    options: ApiClientRequestOptions = {},
  ): Promise<T> {
    const {
      accessToken,
      fetcher: customFetcher,
      ...requestOptions
    } = options;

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

  /**
   * GET request returning Blob.
   */
  getBlob(
    endpoint: string,
    signal?: AbortSignal,
    fetcher?: Fetcher,
  ): Promise<Blob> {
    return requestBlob(endpoint, signal, fetcher);
  },

  /**
   * GET request.
   */
  get<T>(
    endpoint: string,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ): Promise<T> {
    return request<T>(
      endpoint,
      {
        ...options,
        method: "GET",
      },
      fetcher,
    );
  },

  /**
   * POST request.
   */
  post<T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ): Promise<T> {
    return request<T>(
      endpoint,
      {
        ...options,
        method: "POST",
        body,
      },
      fetcher,
    );
  },

  /**
   * PUT request.
   */
  put<T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ): Promise<T> {
    return request<T>(
      endpoint,
      {
        ...options,
        method: "PUT",
        body,
      },
      fetcher,
    );
  },

  /**
   * PATCH request.
   */
  patch<T>(
    endpoint: string,
    body: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ): Promise<T> {
    return request<T>(
      endpoint,
      {
        ...options,
        method: "PATCH",
        body,
      },
      fetcher,
    );
  },

  /**
   * DELETE request.
   */
  delete<T>(
    endpoint: string,
    options?: Omit<ApiRequestOptions, "method" | "body">,
    fetcher?: Fetcher,
  ): Promise<T> {
    return request<T>(
      endpoint,
      {
        ...options,
        method: "DELETE",
      },
      fetcher,
    );
  },
};

export { apiClient, request, requestBlob };
