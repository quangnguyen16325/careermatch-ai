import { ApiError } from "../../shared/api";
export function studentError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session expired. Sign in again.";
    if (error.status === 403)
      return "This account cannot access this Student resource.";
    if (error.code === "CV_FILE_NOT_FOUND")
      return "The CV file is missing from storage. Upload the CV again before starting analysis.";
    if (error.code === "CV_FILE_INTEGRITY_ERROR")
      return "The stored CV could not be verified. Upload the CV again before starting analysis.";
    if (error.code === "CV_STORAGE_ACCESS_FAILED")
      return "The stored CV could not be opened. Your uploaded file remains saved; try again after storage access is restored.";
    if (error.code === "CV_STORAGE_UNAVAILABLE")
      return "CV storage is temporarily unavailable. Your uploaded CV remains saved; try again later without uploading it again.";
    if (error.code === "PROFILE_VERSION_CONFLICT")
      return "Your profile changed in another session. Reload the saved profile before saving again; your unsaved edits are still shown.";
    if (error.code === "AI_CONSENT_REQUIRED")
      return "This analysis uses an external AI provider. Read and select the consent option before trying again.";
    if (error.code === "CV_ANALYSIS_IN_PROGRESS" || error.status === 409)
      return "An operation is already in progress or the resource changed. Refresh its status before trying again.";
    if (error.status === 413)
      return "The CV is too large. Choose a file at most 10 MiB.";
    if (error.status === 400)
      return "The submitted data or document is not supported. Check the fields and use a valid PDF or DOCX.";
    if (error.status === 404)
      return "This item is no longer available. Reload the list.";
    if (error.status === 429)
      return "Too many requests. Wait a moment before trying again.";
    if (error.status >= 500)
      return "The analysis service is temporarily unavailable. Refresh the status before starting another analysis.";
  }
  if (error instanceof Error && error.name === "AnalysisResponseError")
    return error.message;
  return "We could not complete this request. Check your connection and try again.";
}

export function rejectionAnalysisErrorMessage(error: unknown): string {
  const code =
    error instanceof ApiError
      ? error.code
      : typeof error === "string"
        ? error
        : undefined;
  const status = error instanceof ApiError ? error.status : undefined;

  if (code === "NETWORK_ERROR" || status === 0)
    return "Could not connect to the server. Check your connection and try again.";
  if (
    code === "AUTHENTICATION_REQUIRED" ||
    code === "AUTHENTICATION_ERROR" ||
    status === 401
  )
    return "Your session has expired. Sign in again.";
  if (code === "APPLICATION_NOT_FOUND")
    return "The application could not be found.";
  if (code === "REJECTION_ANALYSIS_NOT_FOUND")
    return "Request rejection analysis before viewing its improvement previews.";
  if (status === 404)
    return "The rejection improvement service is not available on this server version. Refresh and try again.";
  if (
    code === "APPLICATION_NOT_DECLINED" ||
    code === "INVALID_APPLICATION_STATUS"
  )
    return "AI analysis is only available for declined applications.";
  if (code === "AI_TIMEOUT")
    return "The AI analysis is taking longer than expected. Your request status will be checked again.";
  if (code === "AI_INVALID_RESPONSE" || code === "AI_INVALID_REQUEST")
    return "The AI service returned an invalid response. Please retry the analysis.";
  if (
    code === "AI_CONFIGURATION_ERROR" ||
    code === "AI_UNAVAILABLE" ||
    code === "AI_BUSY"
  )
    return "The AI analysis service is temporarily unavailable. Please try again later.";
  if (code === "AI_RATE_LIMITED")
    return "The AI provider is busy. Please wait a moment and retry.";
  if (code === "DATABASE_ERROR")
    return "Analysis status could not be saved. Refresh and retry the analysis.";
  if (
    code === "CV_STORAGE_UNAVAILABLE" ||
    code === "CV_TEXT_UNREADABLE" ||
    code === "CV_TEXT_TOO_LONG" ||
    code === "UNSUPPORTED_CV_TYPE" ||
    code === "FILE_TOO_LARGE" ||
    code === "CV_DOCUMENT_LIMIT_EXCEEDED"
  )
    return "The submitted CV could not be read. Upload a readable PDF or DOCX before retrying.";
  if (code === "SUBMITTED_CV_REQUIRED")
    return "This application has no available submitted CV to analyze.";
  if (status !== undefined && status >= 500)
    return "The AI analysis service is temporarily unavailable. Please try again later.";
  return "Your AI analysis could not be completed. You can retry the analysis.";
}
