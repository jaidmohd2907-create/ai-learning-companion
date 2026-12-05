import { CheckCircle2, Cpu, Shield } from "lucide-react";
import { CONCEPT_CARD, MAX_HINTS, MAX_TURNS } from "../shared/conceptCard";
import { GradientButton } from "./ui/GradientButton";
import { Modal } from "./ui/Modal";
import { StatusBadge } from "./ui/StatusBadge";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** Responsive reference modal displaying the single-source-of-truth Binary Search Concept Card. */
export function ConceptCardModal({ open, onClose }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={CONCEPT_CARD.title}
      subtitle={CONCEPT_CARD.learningObjective}
      maxWidthClass="max-w-xl"
      footer={
        <GradientButton variant="primary" size="sm" onClick={onClose}>
          Got It
        </GradientButton>
      }
    >
      <div className="space-y-5 text-sm">
        {/* Algorithm steps */}
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-text)" }}>
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            Core Algorithm (Zero-Indexed, Ascending)
          </h3>
          <ol className="mt-2.5 space-y-2">
            {CONCEPT_CARD.algorithm.map((step, i) => (
              <li
                key={step}
                className="flex items-start gap-2.5 rounded-xl border px-3 py-2"
                style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
              >
                <span
                  className="font-mono-num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold text-white"
                  style={{ backgroundImage: "var(--brand-gradient)" }}
                >
                  {i + 1}
                </span>
                <span className="font-mono-num text-xs leading-relaxed sm:text-[13px]" style={{ color: "var(--text)" }}>
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Key Complexity Points */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-text)" }}>
            Key Properties
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {CONCEPT_CARD.keyPoints.map((pt) => (
              <StatusBadge key={pt} tone="purple">
                {pt}
              </StatusBadge>
            ))}
          </div>
        </div>

        {/* Checkpoints */}
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--brand-text)" }}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Mastery Checkpoints
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
            {CONCEPT_CARD.checkpoints.map((cp) => (
              <li key={cp} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: "var(--brand)" }} />
                <span>{cp}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Tutoring Guardrails Note */}
        <div
          className="flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--info-bg)",
            borderColor: "var(--info-border)",
            color: "var(--info-text)",
          }}
        >
          <Shield className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Teach, Don&apos;t Tell Rules:</strong> Each AI Tutor run is capped at{" "}
            <strong>{MAX_TURNS} turns</strong>, <strong>{MAX_HINTS} progressive hints</strong>, and{" "}
            <strong>1 neutral clarifying question</strong> — enforced server-side with HMAC-signed state tokens.
          </span>
        </div>
      </div>
    </Modal>
  );
}
