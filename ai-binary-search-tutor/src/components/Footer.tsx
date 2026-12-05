import { Heart, ShieldCheck, Sparkles } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import type { WorkspaceTab } from "./Header";

interface Props {
  onNavigate?: (tab: WorkspaceTab) => void;
}

/** Professional AI SaaS footer with About, Features, Credits & Copyright (no invented links/contacts). */
export function Footer({ onNavigate }: Props) {
  return (
    <footer
      aria-label="About and credits"
      className="mt-12 border-t backdrop-blur-md"
      style={{
        backgroundColor: "var(--surface-glass)",
        borderColor: "var(--border)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
          {/* Brand Column */}
          <div className="space-y-3.5">
            <div className="group flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9" />
              <div>
                <h2 className="font-display text-base font-extrabold" style={{ color: "var(--text)" }}>
                  The AI Learning Companion
                </h2>
                <p className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>
                  Teach, Don&apos;t Tell
                </p>
              </div>
            </div>

            <p className="max-w-sm text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Created for learners who want to understand concepts, not just memorize answers.
            </p>

            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--brand-soft)",
                borderColor: "var(--brand-border)",
                color: "var(--brand-text)",
              }}
            >
              <span>Crafted with</span>
              <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-label="love" />
              <span>by Mohd Zaid</span>
            </div>
          </div>

          {/* About Column */}
          <div>
            <h3
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text)" }}
            >
              About
            </h3>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
              An AI-powered interactive learning studio focused on Binary Search. Every tutoring turn
              guides reasoning with Socratic hints while enforcing strict server-side guardrails.
            </p>
            <p
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: "var(--found-text)" }}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Zero login · Zero personal data
            </p>
          </div>

          {/* Features Column */}
          <div>
            <h3
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text)" }}
            >
              Features
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                { label: "Socratic AI Tutor", tab: "tutor" as WorkspaceTab },
                { label: "Interactive Visualizer", tab: "visualizer" as WorkspaceTab },
                { label: "Step-by-Step Practice Mode", tab: "practice" as WorkspaceTab },
                { label: "Learning Analytics Dashboard", tab: "dashboard" as WorkspaceTab },
              ].map((item) => (
                <li key={item.label}>
                  {onNavigate ? (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(item.tab);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="cursor-pointer text-left transition-colors hover:text-[var(--brand-text)]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {item.label}
                    </button>
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>{item.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Credits Column */}
          <div>
            <h3
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text)" }}
            >
              Credits
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div>
                <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Creator
                </dt>
                <dd style={{ color: "var(--text-muted)" }}>Mohd Zaid</dd>
              </div>
              <div>
                <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Technology
                </dt>
                <dd style={{ color: "var(--text-muted)" }}>React, Vite, TypeScript, Gemini AI</dd>
              </div>
              <div>
                <dt className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Speciality
                </dt>
                <dd style={{ color: "var(--text-muted)" }}>
                  Smart tutoring, interactive visualizations, quizzes &amp; coding practice.
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div
          className="mt-8 flex flex-col items-center justify-between gap-2.5 border-t pt-6 text-center text-xs sm:flex-row sm:text-left"
          style={{
            borderColor: "var(--border)",
            color: "var(--text-muted)",
          }}
        >
          <p className="font-medium" style={{ color: "var(--text-secondary)" }}>
            Copyright © 2026 Mohd Zaid. All Rights Reserved.
          </p>
          <p className="inline-flex items-center gap-1.5 font-medium" style={{ color: "var(--brand-text)" }}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Made with passion, creativity &amp; AI.
          </p>
        </div>
      </div>
    </footer>
  );
}
