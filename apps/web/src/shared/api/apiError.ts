
import type {
  ApiErrorPayload,
  ApiFailure,
} from "./apiTypes";

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function normalizeApiFailure(
  status: number,
  payload: unknown,
): ApiFailure {
  const body: ApiErrorPayload = isRecord(payload)
    ? payload
    : {};

  const details = Array.isArray(body.message)
    ? body.message.filter(
        (item): item is string =>
          typeof item === "string",
      )
    : [];

  const message =
    typeof body.message === "string"
      ? body.message
      : details.length > 0
        ? details.join(" ")
        : "An unexpected API error occurred.";

  return {
    status,
    ...(typeof body.code === "string"
      ? { code: body.code }
      : {}),
    message,
    details,
    ...(typeof body.requestId === "string"
      ? { requestId: body.requestId }
      : {}),
  };
}

class ApiError extends Error {
  readonly failure: ApiFailure;

  constructor(failure: ApiFailure) {
    super(failure.message);

    this.name = "ApiError";
    this.failure = failure;
  }

  get status(): number {
    return this.failure.status;
  }

  get code(): string | undefined {
    return this.failure.code;
  }

  get details(): string[] | undefined {
    return this.failure.details;
  }
}
export {
  ApiError,
  normalizeApiFailure,
};
