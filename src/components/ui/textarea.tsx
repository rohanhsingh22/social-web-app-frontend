import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea"> & { variant?: "outline" | "plain" }
>(({ className, variant = "outline", ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "block min-w-0 w-full px-2.5 py-2 text-base leading-5 text-ink placeholder:text-ink-subtle disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
        variant === "outline" &&
          "min-h-16 rounded-lg border border-line-strong bg-surface transition-colors focus-visible:border-[var(--ring)] aria-invalid:border-danger-ink enabled:hover:border-ink-subtle motion-reduce:transition-none",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
