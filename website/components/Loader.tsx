export function Loader({
  size = "md",
  label,
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "h-4 w-4 border-[2px]"
      : size === "lg"
      ? "h-10 w-10 border-[3px]"
      : "h-6 w-6 border-[2.5px]";

  return (
    <span className={`inline-flex items-center justify-center gap-2 ${className}`}>
      <span className="relative inline-flex items-center justify-center">
        <span
          className={`${dims} animate-spin rounded-full border-stone-300 border-t-amber-700`}
        />
        {size === "lg" && (
          <span className="absolute h-2 w-2 animate-pulse rounded-full bg-stone-900" />
        )}
      </span>
      {label && <span className="text-xs font-medium text-stone-600">{label}</span>}
    </span>
  );
}
