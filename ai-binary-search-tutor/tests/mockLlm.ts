// Mock Gemini client for tests — implements the LLM interface.
import type { EvalResult, GenResult } from "../src/shared/types";
import type { EvaluateInput, GenerateInput, LLM } from "../src/engine/llm";

export class MockLLM implements LLM {
  evalResult: EvalResult;
  genResults: GenResult[];
  failEvaluate = false;
  failGenerate = false;
  evaluateCalls = 0;
  generateCalls = 0;
  lastGenerateInput: GenerateInput | null = null;

  constructor(evalResult: EvalResult, genResults: GenResult[]) {
    this.evalResult = evalResult;
    this.genResults = genResults;
  }

  async evaluate(_input: EvaluateInput): Promise<EvalResult> {
    this.evaluateCalls++;
    if (this.failEvaluate) throw new Error("provider down");
    return this.evalResult;
  }

  async generate(input: GenerateInput): Promise<GenResult> {
    this.generateCalls++;
    this.lastGenerateInput = input;
    if (this.failGenerate) throw new Error("provider down");
    const next = this.genResults[Math.min(this.generateCalls - 1, this.genResults.length - 1)];
    return next;
  }
}

export function attemptEval(overrides: Partial<EvalResult> = {}): EvalResult {
  return {
    intent: "attempt",
    checklist: {
      initialLowHigh: true,
      midSequence: true,
      lowHighUpdates: true,
      finalIndex: true,
      midCount: true,
    },
    missingInfo: false,
    misconception: null,
    misconceptionTag: null,
    understandingEvidence: "The learner traced the search correctly.",
    ...overrides,
  };
}

export function allFalseChecklist() {
  return {
    initialLowHigh: false,
    midSequence: false,
    lowHighUpdates: false,
    finalIndex: false,
    midCount: false,
  };
}
