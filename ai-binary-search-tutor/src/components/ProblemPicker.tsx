import { Shuffle, SlidersHorizontal, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import {
  generateBinarySearchProblem,
  PROBLEM_BANK,
  type PracticeProblem,
  type TargetPresence,
} from "../shared/problems";
import { DIFFICULTY_META } from "./ui/difficulty";
import { Dropdown, type DropdownItem } from "./ui/Dropdown";
import { GlassCard } from "./ui/GlassCard";
import { GradientButton } from "./ui/GradientButton";
import { Modal } from "./ui/Modal";
import { StatusBadge } from "./ui/StatusBadge";

interface Props {
  activeProblem: PracticeProblem;
  onSelectProblem: (problem: PracticeProblem) => void;
  switchHint?: string;
  solvedIds?: Set<string>;
}

/** Modern glassmorphic problem selector with custom Dropdown & Generator Modal. */
export function ProblemPicker({ activeProblem, onSelectProblem, switchHint, solvedIds }: Props) {
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [genLength, setGenLength] = useState(9);
  const [genMode, setGenMode] = useState<TargetPresence>("present");
  const [allowNegatives, setAllowNegatives] = useState(false);

  const isCustom = !PROBLEM_BANK.some((p) => p.id === activeProblem.id);
  const diff = DIFFICULTY_META[activeProblem.difficulty];

  const items: DropdownItem[] = useMemo(() => {
    const bankItems: DropdownItem[] = PROBLEM_BANK.map((p) => {
      const meta = DIFFICULTY_META[p.difficulty];
      const solved = solvedIds?.has(p.id);
      return {
        value: p.id,
        label: p.title,
        subtitle: `n = ${p.array.length} · target = ${p.target} · ${p.description}`,
        badge: (
          <span className="inline-flex items-center gap-1">
            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
            {solved && <StatusBadge tone="emerald">Solved</StatusBadge>}
          </span>
        ),
      };
    });

    if (isCustom) {
      bankItems.unshift({
        value: activeProblem.id,
        label: activeProblem.title,
        subtitle: activeProblem.description,
        badge: <StatusBadge tone="purple">Custom</StatusBadge>,
      });
    }
    return bankItems;
  }, [activeProblem, isCustom, solvedIds]);

  const handleGenerate = () => {
    const fresh = generateBinarySearchProblem({
      length: genLength,
      targetMode: genMode,
      allowNegatives,
    });
    onSelectProblem(fresh);
    setGeneratorOpen(false);
  };

  return (
    <>
      <GlassCard className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--brand-text)" }}
            >
              Active Challenge
            </span>
            <StatusBadge tone={diff.tone} dot>
              {diff.label}
            </StatusBadge>
            {solvedIds?.has(activeProblem.id) && (
              <StatusBadge tone="emerald">Completed</StatusBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GradientButton
              variant="secondary"
              size="xs"
              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              onClick={() => setGeneratorOpen(true)}
            >
              Custom Generator
            </GradientButton>
            <GradientButton
              variant="primary"
              size="xs"
              leftIcon={<Shuffle className="h-3.5 w-3.5" />}
              onClick={() =>
                onSelectProblem(
                  generateBinarySearchProblem({
                    length: genLength,
                    targetMode: "random",
                    allowNegatives,
                  }),
                )
              }
            >
              Random Array
            </GradientButton>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center">
          <Dropdown
            items={items}
            value={activeProblem.id}
            onChange={(val) => {
              const found = PROBLEM_BANK.find((p) => p.id === val);
              if (found) onSelectProblem(found);
            }}
            ariaLabel="Select a Binary Search problem"
            className="flex-1"
          />
          {switchHint && (
            <p className="text-xs leading-relaxed lg:max-w-xs" style={{ color: "var(--text-muted)" }}>
              {switchHint}
            </p>
          )}
        </div>
      </GlassCard>

      {/* Responsive Modal for Custom Sorted Array Generator */}
      <Modal
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        title="Generate Custom Binary Search Problem"
        subtitle="Creates a strictly ascending, distinct, zero-indexed integer array within the Concept Card rules."
        footer={
          <>
            <GradientButton variant="secondary" size="sm" onClick={() => setGeneratorOpen(false)}>
              Cancel
            </GradientButton>
            <GradientButton
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={handleGenerate}
            >
              Generate Problem
            </GradientButton>
          </>
        }
      >
        <div className="space-y-5">
          {/* Array Length Slider */}
          <div>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="modal-gen-len" className="font-semibold" style={{ color: "var(--text)" }}>
                Array Length
              </label>
              <span
                className="font-mono-num rounded-lg border px-2.5 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: "var(--brand-soft)",
                  borderColor: "var(--brand-border)",
                  color: "var(--brand-text)",
                }}
              >
                n = {genLength}
              </span>
            </div>
            <input
              id="modal-gen-len"
              type="range"
              min={5}
              max={15}
              value={genLength}
              onChange={(e) => setGenLength(Number(e.target.value))}
              className="mt-2.5 w-full"
            />
            <div className="mt-1 flex justify-between text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
              <span>5 (Beginner)</span>
              <span>10 (Intermediate)</span>
              <span>15 (Advanced)</span>
            </div>
          </div>

          {/* Target Behavior Selector */}
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>
              Target Scenario
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "present", label: "Present Target", desc: "Guaranteed inside array" },
                  { id: "absent", label: "Absent Target", desc: "Trace until low > high" },
                  { id: "boundary", label: "Boundary Edge", desc: "First or last index" },
                  { id: "random", label: "Surprise Mix", desc: "Randomized scenario" },
                ] as const
              ).map((opt) => {
                const selected = genMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGenMode(opt.id)}
                    className="cursor-pointer rounded-xl border p-3 text-left transition-all"
                    style={
                      selected
                        ? {
                            backgroundColor: "var(--brand-soft)",
                            borderColor: "var(--brand)",
                          }
                        : {
                            backgroundColor: "var(--surface-muted)",
                            borderColor: "var(--border)",
                          }
                    }
                  >
                    <p
                      className="text-xs font-bold"
                      style={{ color: selected ? "var(--brand-text)" : "var(--text)" }}
                    >
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Negative Values Toggle */}
          <label
            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
          >
            <div>
              <span className="block text-sm font-semibold" style={{ color: "var(--text)" }}>
                Include Negative Integers
              </span>
              <span className="block text-xs" style={{ color: "var(--text-muted)" }}>
                Practice comparing signed numbers in sorted ascending order.
              </span>
            </div>
            <input
              type="checkbox"
              checked={allowNegatives}
              onChange={(e) => setAllowNegatives(e.target.checked)}
              className="h-4 w-4 rounded accent-violet-600"
            />
          </label>
        </div>
      </Modal>
    </>
  );
}
