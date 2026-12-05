import type { ProblemDifficulty } from "../../shared/problems";
import type { BadgeTone } from "./StatusBadge";

export type DisplayDifficulty = "Beginner" | "Intermediate" | "Advanced";

export const DIFFICULTY_META: Record<
  ProblemDifficulty,
  { label: DisplayDifficulty; tone: BadgeTone; description: string }
> = {
  intro: {
    label: "Beginner",
    tone: "emerald",
    description: "Shorter arrays focused on core mid calculation and range halving.",
  },
  standard: {
    label: "Intermediate",
    tone: "purple",
    description: "Classic traces, boundary targets, and absent-target termination.",
  },
  challenge: {
    label: "Advanced",
    tone: "amber",
    description: "Larger arrays, negative values, and multi-step edge cases.",
  },
};
