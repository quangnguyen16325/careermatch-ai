import { Button } from "../../../components/ui/Button";
import { useStudentApplications } from "./studentApplicationsContext";

export function StudentApplicationsStatusNotice() {
  const { loadState, loadError, refreshApplications } =
    useStudentApplications();

  if (loadState !== "error") return null;

  return (
    <div
      role="alert"
      className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4"
    >
      <p className="text-sm font-medium text-rose-800">
        Application status could not be loaded. {loadError}
      </p>
      <Button
        className="mt-3"
        size="sm"
        variant="secondary"
        onClick={() => void refreshApplications()}
      >
        Retry application status
      </Button>
    </div>
  );
}
