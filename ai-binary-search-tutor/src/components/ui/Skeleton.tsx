import { cn } from "../../utils/cn";

export function SkeletonLine({ className }: { className?: string }) {
  return <div className={cn("skeleton-shimmer h-3 rounded-full", className)} aria-hidden="true" />;
}

/** Animated AI Tutor thinking & shimmer loading skeleton. */
export function TutorTypingSkeleton() {
  return (
    <div className="flex items-start gap-3" role="status" aria-live="polite">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-xs font-bold text-white"
        style={{ backgroundImage: "var(--brand-gradient)", borderColor: "rgba(255,255,255,0.16)" }}
        aria-hidden="true"
      >
        AI
      </div>
      <div
        className="w-full max-w-md rounded-2xl rounded-tl-sm border p-3.5"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border-strong)",
        }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--brand-text)" }}>
          <span>Analyzing your Binary Search trace</span>
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
          </span>
        </div>
        <div className="mt-3 space-y-2">
          <SkeletonLine className="w-[88%]" />
          <SkeletonLine className="w-[64%]" />
        </div>
      </div>
    </div>
  );
}
