import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, AlertTriangle, CheckCircle2, LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Nonblocking chat feedback; persistent restrictions remain visible until dismissed. */
export function ChatFeedback({ message, tone = "error", persistent = false }: {
  message: string;
  tone?: "error" | "warning" | "sending" | "success";
  persistent?: boolean;
}) {
  const [visible, setVisible] = useState(tone !== "sending");

  useEffect(() => {
    if (tone === "sending") {
      const timer = window.setTimeout(() => setVisible(true), 400);
      return () => window.clearTimeout(timer);
    }
    if (!persistent) {
      const timer = window.setTimeout(() => setVisible(false), 6000);
      return () => window.clearTimeout(timer);
    }
  }, [persistent, tone]);

  if (!visible) return null;
  const Icon = tone === "sending" ? LoaderCircle : tone === "warning" ? AlertTriangle : tone === "success" ? CheckCircle2 : AlertCircle;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[100] flex justify-center sm:inset-x-auto sm:bottom-5 sm:right-5">
      <div role={tone === "error" ? "alert" : "status"} className="pointer-events-auto flex w-fit max-w-sm items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink shadow-[var(--floating-shadow)]">
        <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone === "error" ? "text-danger-ink" : tone === "warning" ? "text-warning-ink" : tone === "success" ? "text-success-ink" : "text-brand-ink motion-safe:animate-spin")} />
        <p className="min-w-0 leading-5">{message}</p>
        {tone !== "sending" && <button type="button" aria-label="Dismiss message" onClick={() => setVisible(false)} className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-md text-ink-muted hover:bg-surface-hover hover:text-ink"><X className="size-3.5" aria-hidden /></button>}
      </div>
    </div>,
    document.body,
  );
}
