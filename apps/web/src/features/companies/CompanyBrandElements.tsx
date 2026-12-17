import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useState } from "react";
import { BadgeCheck } from "lucide-react";

export function getCompanyInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "CM";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}

export function CompanyAvatar({
  name,
  logoUrl,
  size = "md",
  priority = false,
  className = "",
}: {
  name: string;
  logoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  priority?: boolean;
  className?: string;
}) {
  const ui = useUiCopy();
  const [failed, setFailed] = useState(false);

  const sizeStyles = {
    xs: "size-6 rounded-md text-[10px]",
    sm: "size-9 rounded-xl text-xs",
    md: "size-12 rounded-xl text-sm",
    lg: "size-16 rounded-2xl text-lg",
    xl: "size-20 rounded-2xl text-xl sm:size-24 sm:text-2xl",
  }[size];

  const showImage = Boolean(logoUrl) && !failed;

  if (showImage && logoUrl) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-slate-200/90 bg-white shadow-xs ${sizeStyles} ${className}`}
      >
        <img
          src={logoUrl}
          alt={ui("{0} logo", name)}
          className="h-full w-full object-contain p-1"
          loading={priority ? undefined : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#007c5a] via-[#059669] to-[#0f766e] font-bold tracking-tight text-white shadow-xs ${sizeStyles} ${className}`}
    >
      {getCompanyInitials(name)}
    </span>
  );
}

export function CompanyCoverBanner({
  name,
  coverUrl,
  priority = true,
  className = "",
  children,
}: {
  name: string;
  coverUrl?: string | null;
  priority?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const ui = useUiCopy();
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(coverUrl) && !failed;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#0b2e26] via-[#0e4f3f] to-[#007c5a] ${className}`}
    >
      {showImage && coverUrl ? (
        <>
          <img
            src={coverUrl}
            alt={ui("{0} cover banner", name)}
            className="h-full w-full object-cover"
            {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
            decoding="async"
            onError={() => setFailed(true)}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 25%, rgba(52, 211, 153, 0.28), transparent 48%), radial-gradient(circle at 82% 20%, rgba(16, 185, 129, 0.22), transparent 45%), radial-gradient(circle at 60% 90%, rgba(20, 184, 166, 0.18), transparent 50%)",
          }}
        />
      )}
      {children}
    </div>
  );
}

export function CompanyVerifiedBadge({
  status,
  compact = false,
}: {
  status?: string | null;
  compact?: boolean;
}) {
  const ui = useUiCopy();
  if (status !== "VERIFIED") return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-semibold text-emerald-800 ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <BadgeCheck
        aria-hidden="true"
        size={compact ? 12 : 14}
        className="text-emerald-600"
      />
      <span>{ui("Verified")}</span>
    </span>
  );
}
