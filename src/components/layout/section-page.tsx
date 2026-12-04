import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionPage({
  title,
  titleId,
  description,
  action,
  children,
}: {
  title: string;
  titleId?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="lg:h-full lg:overflow-hidden">
      <div className="mx-auto flex max-w-[66rem] flex-col px-4 pb-7 pt-5 sm:px-7 md:pt-8 lg:h-full lg:min-h-0 lg:px-8 lg:pb-3">
        <header className="workspace-heading mb-5 flex shrink-0 flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-6">
          <div>
            <h1 id={titleId}>{title}</h1>
            {description && (
              <p>{description}</p>
            )}
          </div>
          {action}
        </header>
        {children}
      </div>
    </div>
  );
}

export function SectionScrollRegion({
  labelledBy,
  children,
  className,
  ref,
  ...props
}: ComponentPropsWithRef<"div"> & {
  labelledBy: string;
}) {
  return (
    <div
      ref={ref}
      role="region"
      aria-labelledby={labelledBy}
      tabIndex={0}
      {...props}
      className={cn(
        "sidebar-scrollbar min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink lg:-mr-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:scroll-py-4 lg:pb-4 lg:pr-2 lg:[scrollbar-gutter:stable]",
        className,
      )}
    >
      {children}
    </div>
  );
}
