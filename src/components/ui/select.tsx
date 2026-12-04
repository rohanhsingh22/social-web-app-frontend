import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const Select = React.forwardRef<
  HTMLSelectElement,
  React.ComponentProps<"select"> & { containerClassName?: string }
>(({ className, containerClassName, children, multiple, size, ...props }, ref) => {
  const isDropdown = !multiple && (!size || size === 1);

  return (
    <span className={cn("relative block min-w-0", containerClassName)}>
      <select
        ref={ref}
        className={cn(
          "peer w-full rounded-lg border border-line-strong bg-surface ps-2.5 text-base text-ink transition-colors focus-visible:border-[var(--ring)] aria-invalid:border-danger-ink enabled:hover:border-ink-subtle disabled:cursor-not-allowed disabled:opacity-50 scheme-light dark:scheme-dark sm:text-sm motion-reduce:transition-none",
          isDropdown && "h-9 appearance-none pe-8 pointer-coarse:min-h-11 forced-colors:appearance-auto",
          className,
        )}
        multiple={multiple}
        size={size}
        {...props}
      >
        {children}
      </select>
      {isDropdown && (
        <ChevronDown
          className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted peer-disabled:opacity-50 forced-colors:hidden"
          aria-hidden
        />
      )}
    </span>
  );
});
Select.displayName = "Select";

export { Select };
