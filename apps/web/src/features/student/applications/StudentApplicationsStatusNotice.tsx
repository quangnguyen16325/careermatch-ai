import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { Button } from "../../../components/ui/Button";
import { useStudentApplications } from "./studentApplicationsContext";

export function StudentApplicationsStatusNotice() {
  const ui = useUiCopy();
  const { loadState, loadError, refreshApplications } =
    useStudentApplications();

  if (loadState !== "error") return null;

  return (
    <div
      role="alert"
      className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4"
    >
      <p className="text-sm font-medium text-rose-800">
        {ui("Application status could not be loaded.")} {ui(loadError)}
      </p>
      <Button
        className="mt-3"
        size="sm"
        variant="secondary"
        onClick={() => void refreshApplications()}
      >
        {ui("Retry application status")}
      </Button>
    </div>
  );
}
