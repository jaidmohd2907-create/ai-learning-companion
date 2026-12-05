import { motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lightbulb,
  Sparkles,
  User,
} from "lucide-react";
import type { Action, MisconceptionTag, Verdict } from "../shared/types";
import { StatusBadge, type BadgeTone } from "./ui/StatusBadge";
import { Tooltip } from "./ui/Tooltip";

export interface ChatMsg {
  id: number;
  role: "learner" | "tutor";
  kind?: Action | "welcome";
  text: string;
  verdict?: Verdict | null;
  misconceptionTag?: MisconceptionTag;
}

const KIND_META: Record<
  string,
  {
    label: string;
    tone: BadgeTone;
    bg: string;
    border: string;
    text: string;
    Icon: typeof Sparkles;
  }
> = {
  welcome: {
    label: "AI Learning Companion",
    tone: "purple",
    bg: "var(--surface)",
    border: "var(--border)",
    text: "var(--text)",
    Icon: Sparkles,
  },
  clarify: {
    label: "Clarifying Question",
    tone: "blue",
    bg: "var(--info-bg)",
    border: "var(--info-border)",
    text: "var(--info-text)",
    Icon: HelpCircle,
  },
  hint1: {
    label: "Hint 1 · First Mid",
    tone: "amber",
    bg: "var(--warn-bg)",
    border: "var(--warn-border)",
    text: "var(--warn-text)",
    Icon: Lightbulb,
  },
  hint2: {
    label: "Hint 2 · Narrow Range",
    tone: "orange",
    bg: "var(--hint2-bg)",
    border: "var(--hint2-border)",
    text: "var(--hint2-text)",
    Icon: Lightbulb,
  },
  redirect: {
    label: "Stay on Task",
    tone: "slate",
    bg: "var(--surface)",
    border: "var(--border-strong)",
    text: "var(--text)",
    Icon: Compass,
  },
  reveal: {
    label: "Reference Solution",
    tone: "emerald",
    bg: "var(--success-bg)",
    border: "var(--success-border)",
    text: "var(--success-text)",
    Icon: CheckCircle2,
  },
  summary: {
    label: "Mastery Summary",
    tone: "purple",
    bg: "var(--brand-soft)",
    border: "var(--brand-border)",
    text: "var(--text)",
    Icon: Award,
  },
};

const MISCONCEPTION_INFO: Record<
  Exclude<MisconceptionTag, null>,
  { label: string; tip: string }
> = {
  linear_scan: {
    label: "Linear scan spotted",
    tip: "Binary Search halves the sorted range instead of scanning element by element.",
  },
  unsorted_ok: {
    label: "Sorted invariant",
    tip: "Binary Search requires sorted input so eliminating half the range is guaranteed safe.",
  },
  wrong_mid: {
    label: "Midpoint formula",
    tip: "Use integer floor division: mid = floor((low + high) / 2).",
  },
  wrong_update: {
    label: "Boundary update",
    tip: "Move past mid using low = mid + 1 or high = mid - 1 to avoid infinite loops.",
  },
  off_by_one: {
    label: "Boundary / off-by-one",
    tip: "Arrays are zero-indexed (0 to n - 1) and loop while low <= high.",
  },
  incomplete: {
    label: "More detail needed",
    tip: "Include starting low/high, each mid & value, updates, final result, and check count.",
  },
};

export function ChatMessage({ msg }: { msg: ChatMsg }) {
  if (msg.role === "learner") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-start justify-end gap-2.5"
      >
        <div
          className="max-w-[86%] rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-white sm:max-w-[80%]"
          style={{
            backgroundImage: "var(--brand-gradient)",
            boxShadow: "var(--brand-glow)",
          }}
        >
          <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
          {msg.verdict && (
            <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-white/15 pt-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/85">
                Evaluated: {msg.verdict}
              </span>
            </div>
          )}
        </div>
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-strong)",
            color: "var(--text-secondary)",
          }}
          aria-hidden="true"
        >
          <User className="h-4 w-4" />
        </div>
      </motion.div>
    );
  }

  const meta = KIND_META[msg.kind ?? "welcome"];
  const Icon = meta.Icon;
  const mis = msg.misconceptionTag ? MISCONCEPTION_INFO[msg.misconceptionTag] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="flex items-start justify-start gap-2.5"
    >
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-white"
        style={{
          backgroundImage: "var(--brand-gradient)",
          borderColor: "rgba(255,255,255,0.16)",
        }}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </div>

      <div
        className="max-w-[88%] rounded-2xl rounded-tl-sm border px-4 py-3.5 text-sm shadow-sm sm:max-w-[82%]"
        style={{
          backgroundColor: meta.bg,
          borderColor: meta.border,
          color: meta.text,
        }}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <StatusBadge tone={meta.tone} solid>
            {meta.label}
          </StatusBadge>
          {mis && msg.kind !== "clarify" && (
            <Tooltip content={mis.tip}>
              <span
                className="cursor-help rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-secondary)",
                }}
              >
                {mis.label}
              </span>
            </Tooltip>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
      </div>
    </motion.div>
  );
}
