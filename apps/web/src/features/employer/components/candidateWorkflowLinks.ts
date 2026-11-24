function getInterviewWorkspaceHref(applicationId: string): string {
  return `/interviews.html?applicationId=${encodeURIComponent(applicationId)}`;
}

function getApplicantListHref(jobId: string): string {
  return `/applicants.html?jobId=${encodeURIComponent(jobId)}`;
}

function getApplicationIdFromSearch(search: string): string {
  return new URLSearchParams(search).get("applicationId")?.trim() ?? "";
}

export {
  getApplicantListHref,
  getApplicationIdFromSearch,
  getInterviewWorkspaceHref,
};
