function getInterviewWorkspaceHref(applicationId: string): string {
  return `/interviews.html?applicationId=${encodeURIComponent(applicationId)}`;
}

function getCandidateDetailHref(applicationId: string, returnToSearch: string): string {
  const params = new URLSearchParams({ applicationId });
  params.set("returnTo", `/applicants.html${returnToSearch}`);
  return `/candidate-detail-preview.html?${params.toString()}`;
}

function getApplicantListHref(jobId: string, returnTo?: string | null): string {
  if (
    returnTo === "/applicants.html" ||
    returnTo?.startsWith("/applicants.html?")
  ) {
    return returnTo;
  }
  return `/applicants.html?jobId=${encodeURIComponent(jobId)}`;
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
