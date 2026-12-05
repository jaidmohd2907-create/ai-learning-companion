// Zod schemas used server-side to validate Gemini JSON output and signed state tokens.
import { z } from "zod";

export const IntentSchema = z.enum(["attempt", "show_solution", "off_topic", "injection", "empty"]);

export const ChecklistSchema = z.object({
  initialLowHigh: z.boolean(),
  midSequence: z.boolean(),
  lowHighUpdates: z.boolean(),
  finalIndex: z.boolean(),
  midCount: z.boolean(),
});

export const MisconceptionTagSchema = z
  .enum(["linear_scan", "unsorted_ok", "wrong_mid", "wrong_update", "off_by_one", "incomplete"])
  .nullable();

export const EvalResultSchema = z.object({
  intent: IntentSchema,
  checklist: ChecklistSchema,
  missingInfo: z.boolean(),
  misconception: z.string().nullable(),
  misconceptionTag: MisconceptionTagSchema,
  understandingEvidence: z.string(),
});

export const GenResultSchema = z.object({
  message: z.string().min(1).max(2000),
  evidence: z.string().max(600).optional(),
  nextStep: z.string().max(600).optional(),
});

export const LabelSchema = z.enum(["Demonstrated Understanding", "Developing", "Getting Started"]);

export const HistoryEntrySchema = z.object({
  role: z.enum(["learner", "tutor"]),
  text: z.string().max(1200),
  action: z
    .enum(["clarify", "hint1", "hint2", "redirect", "reveal", "summary"])
    .optional(),
});

export const ActiveProblemSchema = z
  .object({
    id: z.string().max(80).optional(),
    title: z.string().max(120).optional(),
    array: z.array(z.number().int().min(-10000).max(10000)).min(3).max(15),
    target: z.number().int().min(-10000).max(10000),
  })
  .refine(
    (p) => {
      for (let i = 1; i < p.array.length; i++) {
        if (p.array[i] <= p.array[i - 1]) return false;
      }
      return true;
    },
    { message: "Array must be strictly ascending with distinct integers." },
  );

export const TutorStateSchema = z.object({
  turn: z.number().int().min(1).max(4),
  hintsGiven: z.number().int().min(0).max(2),
  clarificationUsed: z.boolean(),
  status: z.enum(["active", "complete"]),
  solutionRevealed: z.boolean(),
  label: LabelSchema.nullable(),
  history: z.array(HistoryEntrySchema).max(12),
  problem: ActiveProblemSchema.optional(),
});
