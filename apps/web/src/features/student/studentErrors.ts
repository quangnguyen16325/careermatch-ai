import { ApiError } from "../../shared/api";
export function studentError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session expired. Sign in again.";
    if (error.status === 403)
      return "This account cannot access this Student resource.";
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
