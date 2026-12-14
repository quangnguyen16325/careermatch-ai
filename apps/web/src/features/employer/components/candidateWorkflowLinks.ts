function getInterviewWorkspaceHref(applicationId: string): string {
  return `/interviews?applicationId=${encodeURIComponent(applicationId)}`;
}

function getCandidateDetailHref(
  applicationId: string,
  returnToSearch: string,
  action?: string,
): string {
  const params = new URLSearchParams({ applicationId });
  params.set("returnTo", `/applicants${returnToSearch}`);
  if (action) params.set("action", action);
  return `/candidate-detail-preview?${params.toString()}`;
}

function getApplicantListHref(
  jobId: string,
  returnTo?: string | null,
): string {
  if (
    returnTo === "/applicants" ||
    returnTo?.startsWith("/applicants?") ||
    returnTo === "/applicants.html" ||
    returnTo?.startsWith("/applicants.html?")
  ) {
    return returnTo.replace(/^\/applicants\.html(?=$|\?)/, "/applicants");
  }
  return `/applicants?jobId=${encodeURIComponent(jobId)}`;
}

function getApplicationIdFromSearch(search: string): string {
  return new URLSearchParams(search).get("applicationId")?.trim() ?? "";
}

export {
  getApplicantListHref,
  getApplicationIdFromSearch,
  getCandidateDetailHref,
  getInterviewWorkspaceHref,
};
