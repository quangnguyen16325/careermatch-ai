import { ArrowUpRight } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { useStudentApplications } from "./studentApplicationsContext";
import { StudentJobApplicationAction } from "./StudentJobApplicationAction";
import { applicationStatusLabel } from "./studentApplicationApi";

export function StudentApplicationsPage() {
  const {
    applications,
    loadState,
  } = useStudentApplications();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#007c5a]">
          Your application history
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#17212c]">
          My applications
        </h2>
        <p className="mt-3 leading-7 text-[#5c6672]">
          Review the latest status of each application. Statuses reflect
          information reported by the employer.
        </p>
      </div>

      {loadState === "loading" && (
        <p role="status" className="text-sm font-medium text-[#5c6672]">
          Loading your applications…
        </p>
      )}
      {loadState === "ready" && applications.length === 0 && (
        <Card>
          <h3 className="text-lg font-semibold text-[#17212c]">
            No applications yet
          </h3>
          <p className="mt-2 text-sm text-[#5c6672]">
            Applications you submit will appear here with their latest status.
          </p>
          <a className="action-link mt-4" href="/student?section=jobs">
            Find jobs <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </Card>
      )}
      {loadState === "ready" && applications.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">
          {applications.map((application) => (
            <Card
              key={application.id}
              as="article"
              className="flex min-w-0 flex-col"
            >
              <p className="text-xs font-semibold text-[#007c5a]">
                {application.job.company.name}
              </p>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#17212c]">
                {application.job.title}
              </h3>
              <p className="mt-2 text-sm text-[#5c6672]">
                Application status:{" "}
                <strong>
                  {applicationStatusLabel(application.status)}
                </strong>
              </p>
              <p className="mt-2 text-sm text-[#5c6672]">
                Submitted{" "}
                {new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                }).format(new Date(application.submittedAt))}
              </p>
              <StudentJobApplicationAction
                jobId={application.jobId}
                jobTitle={application.job.title}
              />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
