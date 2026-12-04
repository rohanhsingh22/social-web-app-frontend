import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "block h-9 w-full min-w-0 rounded-lg border border-line-strong bg-surface px-2.5 text-base text-ink transition-colors placeholder:text-ink-subtle focus-visible:border-[var(--ring)] aria-invalid:border-danger-ink enabled:hover:border-ink-subtle disabled:cursor-not-allowed disabled:opacity-50 scheme-light dark:scheme-dark sm:text-sm pointer-coarse:min-h-11 motion-reduce:transition-none",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
