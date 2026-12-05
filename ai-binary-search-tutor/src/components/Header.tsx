import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  Menu,
  Moon,
  PenTool,
  PlayCircle,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "./BrandLogo";
import { Tooltip } from "./ui/Tooltip";

export type WorkspaceTab = "tutor" | "visualizer" | "practice" | "dashboard";
export type Theme = "light" | "dark";

interface Props {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  theme: Theme;
  onToggleTheme: () => void;
  sessionCount: number;
  onOpenConceptCard: () => void;
}

const NAV_ITEMS: {
  id: WorkspaceTab;
  label: string;
  description: string;
  Icon: typeof Sparkles;
}[] = [
  { id: "tutor", label: "AI Tutor", description: "3-turn Socratic Binary Search guide", Icon: Sparkles },
  { id: "visualizer", label: "Visualizer", description: "Animated Low / Mid / High trace", Icon: PlayCircle },
  { id: "practice", label: "Practice Mode", description: "Step-by-step interactive challenges", Icon: PenTool },
  { id: "dashboard", label: "Dashboard", description: "Real learning progress & milestones", Icon: BarChart3 },
];

/** Premium glassmorphic SaaS navbar with custom animated logo, sliding active indicator, theme toggle & mobile menu. */
export function Header({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  sessionCount,
  onOpenConceptCard,
}: Props) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onSelectTab(NAV_ITEMS[(idx + 1) % NAV_ITEMS.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSelectTab(NAV_ITEMS[(idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length].id);
    }
  };

  const selectAndClose = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-xl transition-colors"
      style={{
        backgroundColor: "var(--surface-glass)",
        borderColor: "var(--border)",
      }}
    >
      {/* Subtle electric purple hairline accent along top edge */}
      <div
        className="h-[2px] w-full opacity-80"
        style={{ backgroundImage: "var(--brand-gradient)" }}
        aria-hidden="true"
      />

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: Custom Animated Brand Emblem + Title */}
        <button
          type="button"
          onClick={() => selectAndClose("tutor")}
          className="group flex min-w-0 cursor-pointer items-center gap-3 text-left"
        >
          <BrandLogo className="h-10 w-10" />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-display truncate text-sm font-extrabold tracking-tight sm:text-[17px]"
                style={{ color: "var(--text)" }}
              >
                The AI Learning Companion
              </span>
              <span
                className="hidden rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-flex"
                style={{
                  backgroundColor: "var(--brand-soft)",
                  borderColor: "var(--brand-border)",
                  color: "var(--brand-text)",
                }}
              >
                Teach, Don&apos;t Tell
              </span>
            </div>
            <p className="truncate text-[11px] font-medium sm:hidden" style={{ color: "var(--brand-text)" }}>
              Teach, Don&apos;t Tell
            </p>
            <p className="hidden truncate text-[11px] font-medium sm:block" style={{ color: "var(--text-muted)" }}>
              Binary Search Interactive AI Studio · Learn by Understanding
            </p>
          </div>
        </button>

        {/* Center: Desktop Navigation Pill Bar with Sliding Active Indicator */}
        <nav
          role="tablist"
          aria-label="Primary workspace navigation"
          className="hidden items-center gap-1 rounded-2xl border p-1 lg:flex"
          style={{
            backgroundColor: "var(--surface-muted)",
            borderColor: "var(--border)",
          }}
        >
          {NAV_ITEMS.map(({ id, label, Icon }, idx) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                id={`tab-${id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => onSelectTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className="relative inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors xl:text-sm"
                style={{ color: active ? "#ffffff" : "var(--text-secondary)" }}
              >
                {active && (
                  <motion.span
                    layoutId="active-desktop-nav"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl"
                    style={{
                      backgroundImage: "var(--brand-gradient)",
                      boxShadow: "var(--brand-glow)",
                    }}
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{label}</span>
                {id === "dashboard" && sessionCount > 0 && (
                  <span
                    className="font-mono-num relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
                    style={
                      active
                        ? { backgroundColor: "rgba(255,255,255,0.22)", color: "#ffffff" }
                        : { backgroundColor: "var(--brand-soft)", color: "var(--brand-text)" }
                    }
                  >
                    {sessionCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Concept Card Reference + Theme Toggle + Mobile Menu Button */}
        <div className="flex shrink-0 items-center gap-2">
          <Tooltip content="Binary Search Concept Card & Algorithm Rules" side="bottom">
            <button
              type="button"
              onClick={onOpenConceptCard}
              aria-label="Open Binary Search Concept Card"
              className="btn-glass hidden h-9 cursor-pointer items-center gap-1.5 px-3 text-xs sm:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5" style={{ color: "var(--brand-text)" }} aria-hidden="true" />
              <span className="hidden xl:inline">Concept Card</span>
            </button>
          </Tooltip>

          {/* Polished Animated Theme Toggle Switch */}
          <Tooltip content={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} side="bottom">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="relative flex h-9 w-[66px] cursor-pointer items-center rounded-full border p-1 transition-colors"
              style={{
                backgroundColor: "var(--surface-muted)",
                borderColor: "var(--border-strong)",
              }}
            >
              <motion.span
                layout
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-white shadow-sm"
                style={{
                  backgroundImage: "var(--brand-gradient)",
                  marginLeft: theme === "dark" ? "auto" : "0",
                }}
              >
                {theme === "dark" ? (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </motion.span>
              <span
                className="pointer-events-none absolute left-2.5 opacity-45"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              >
                {theme === "dark" && <Sun className="h-3.5 w-3.5" />}
              </span>
              <span
                className="pointer-events-none absolute right-2.5 opacity-45"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              >
                {theme === "light" && <Moon className="h-3.5 w-3.5" />}
              </span>
            </button>
          </Tooltip>

          {/* Mobile Menu Trigger (< lg) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="btn-glass flex h-9 w-9 cursor-pointer items-center justify-center lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Tablet / Compact Horizontal Bar (visible md to lg, hidden on mobile & desktop) */}
      <div
        className="hidden border-t px-4 py-2 sm:block lg:hidden"
        style={{ borderColor: "var(--border)" }}
      >
        <div
          role="tablist"
          aria-label="Workspace tabs"
          className="mx-auto grid max-w-3xl grid-cols-4 gap-1.5 rounded-xl border p-1"
          style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
        >
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => selectAndClose(id)}
                className="relative flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors"
                style={
                  active
                    ? { backgroundImage: "var(--brand-gradient)", color: "#ffffff" }
                    : { color: "var(--text-secondary)" }
                }
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
                {id === "dashboard" && sessionCount > 0 && (
                  <span
                    className="font-mono-num rounded-full px-1.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: active ? "rgba(255,255,255,0.22)" : "var(--brand-soft)",
                      color: active ? "#ffffff" : "var(--brand-text)",
                    }}
                  >
                    {sessionCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t lg:hidden"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <nav aria-label="Mobile navigation" className="space-y-1.5 px-4 py-3">
              {NAV_ITEMS.map(({ id, label, description, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectAndClose(id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all"
                    style={
                      active
                        ? {
                            backgroundImage: "var(--brand-gradient)",
                            borderColor: "transparent",
                            color: "#ffffff",
                            boxShadow: "var(--brand-glow)",
                          }
                        : {
                            backgroundColor: "var(--surface-muted)",
                            borderColor: "var(--border)",
                            color: "var(--text)",
                          }
                    }
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-bold">{label}</p>
                        <p
                          className="text-[11px]"
                          style={{ color: active ? "rgba(255,255,255,0.82)" : "var(--text-muted)" }}
                        >
                          {description}
                        </p>
                      </div>
                    </div>
                    {id === "dashboard" && sessionCount > 0 && (
                      <span
                        className="font-mono-num rounded-full px-2 py-0.5 text-xs font-bold"
                        style={
                          active
                            ? { backgroundColor: "rgba(255,255,255,0.22)", color: "#ffffff" }
                            : { backgroundColor: "var(--brand-soft)", color: "var(--brand-text)" }
                        }
                      >
                        {sessionCount}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenConceptCard();
                }}
                className="btn-glass flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-sm"
              >
                <BookOpen className="h-4 w-4" style={{ color: "var(--brand-text)" }} aria-hidden="true" />
                <span>View Binary Search Concept Card</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
