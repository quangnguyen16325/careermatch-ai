import "./brand.css";
type BrandLogoProps = {
  symbol?: boolean;
  inverse?: boolean;
  compact?: boolean;
  className?: string;
  decorative?: boolean;
};
/** Shared artwork from the user's selected CM logo. The frame only excludes
 * transparent image padding; it does not mask any part of the actual logo.
 */
export function BrandLogo({
  symbol = false,
  inverse = false,
  compact = false,
  className = "",
  decorative = false,
}: BrandLogoProps) {
  return (
    <span
      className={`brand-logo ${symbol ? "brand-logo--symbol" : ""} ${compact ? "brand-logo--compact" : ""} ${inverse ? "brand-logo--inverse" : ""} ${className}`}
    >
      <img
        src={
          symbol
            ? "/brand/careermatch-symbol.webp"
            : "/brand/careermatch-logo.webp"
        }
        alt={decorative ? "" : "CareerMatch AI"}
        width={symbol ? 512 : 1300}
        height={symbol ? 512 : 433}
        decoding="async"
        className="brand-logo-image"
      />
    </span>
  );
}
