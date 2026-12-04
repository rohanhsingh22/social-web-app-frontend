import { forwardRef, type ComponentProps } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const Checkbox = forwardRef<HTMLInputElement, Omit<ComponentProps<"input">, "type">>(
  ({ className, ...props }, ref) => (
    <span className="relative inline-grid shrink-0 place-items-center">
      <input
        {...props}
        ref={ref}
        type="checkbox"
        className={cn(
          "peer size-4 shrink-0 cursor-pointer appearance-none rounded-[4px] border border-ink-subtle bg-surface checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 forced-colors:appearance-auto",
          className,
        )}
      />
      <Check
        aria-hidden
        className="pointer-events-none absolute size-3 text-primary-foreground opacity-0 peer-checked:opacity-100 peer-disabled:opacity-50 forced-colors:hidden"
      />
    </span>
  ),
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
