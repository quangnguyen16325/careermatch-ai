
type ApiHttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE";

type ApiErrorPayload = {
  code?: string;
  message?: string | string[];
  requestId?: string;
};

type ApiRequestOptions = {
  method?: ApiHttpMethod;
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
  cache?: RequestCache;
};

type ApiFailure = {
  status: number;
  code?: string;
  message: string;
  details: string[];
  requestId?: string;
};

export type {
  ApiHttpMethod,
  ApiErrorPayload,
  ApiRequestOptions,
  ApiFailure,
};
