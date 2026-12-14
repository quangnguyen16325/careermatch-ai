import { chronologicalStatusHistory, type StudentApplication } from "./studentApplicationApi";

export function filterAndSortStudentApplications(
  applications: readonly StudentApplication[],
  query: string,
): StudentApplication[] {
  const normalized = query.trim().toLocaleLowerCase();
  return applications
    .filter((application) => {
      if (!normalized) return true;
      return [application.job.title, application.job.company.name, application.job.location ?? ""]
        .some((value) => value.toLocaleLowerCase().includes(normalized));
    })
    .slice()
    .sort((left, right) => {
      const leftHistory = chronologicalStatusHistory(left);
      const rightHistory = chronologicalStatusHistory(right);
      const leftDate = Date.parse(leftHistory.at(-1)?.createdAt ?? left.submittedAt);
      const rightDate = Date.parse(rightHistory.at(-1)?.createdAt ?? right.submittedAt);
      return rightDate - leftDate || left.id.localeCompare(right.id);
    });
}
