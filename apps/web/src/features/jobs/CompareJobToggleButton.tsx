import { Check, Scales } from "@phosphor-icons/react";
import { Button } from "../../components/ui/Button";
import { useI18n } from "../../shared/i18n";
import { MAX_COMPARE_JOBS, useJobCompare } from "./JobCompareContext";

export function CompareJobToggleButton({
  jobId,
  title,
  companyName,
  size = "sm",
}: {
  jobId: string;
  title: string;
  companyName: string;
  size?: "sm" | "md";
}) {
  const { tx } = useI18n();
  const compare = useJobCompare();

  if (!compare) return null;

  const selected = compare.isSelected(jobId);
  const disabled = !selected && !compare.canAddMore;

  return (
    <Button
      type="button"
      size={size}
      variant={selected ? "primary" : "secondary"}
      disabled={disabled}
      aria-pressed={selected}
      title={
        disabled
          ? tx(
              `You can compare up to ${MAX_COMPARE_JOBS} jobs at once`,
              `Chỉ có thể so sánh tối đa ${MAX_COMPARE_JOBS} việc làm cùng lúc`,
            )
          : undefined
      }
      onClick={() => compare.toggleJob({ id: jobId, title, companyName })}
    >
      {selected ? (
        <>
          <Check size={14} weight="bold" aria-hidden="true" />
          {tx("Selected", "Đã chọn so sánh")}
        </>
      ) : (
        <>
          <Scales size={14} weight="duotone" aria-hidden="true" />
          {tx("Compare", "So sánh")}
        </>
      )}
    </Button>
  );
}
