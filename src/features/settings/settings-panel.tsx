import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SettingsPanel({
  title,
  description,
  action,
  size,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  size?: "lg";
  children: ReactNode;
}) {
  return (
    <section className="settings-panel overflow-hidden rounded-xl border border-line bg-surface">
      <div
        className={cn(
          "settings-panel-header flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line",
          size === "lg" ? "px-5 py-4 sm:px-6" : "px-4 py-3",
        )}
      >
        <div className="min-w-0">
          <h3
            className={cn(
              "font-semibold tracking-tight text-ink",
              size === "lg" && "text-lg",
            )}
          >
            {title}
          </h3>
          {description && (
            <p
              className={cn(
                "mt-1 text-ink-muted",
                size === "lg" ? "text-[15px] leading-6" : "text-sm leading-5",
              )}
            >
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
