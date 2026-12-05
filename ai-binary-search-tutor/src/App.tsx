import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  CheckCircle2,
  PenTool,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchAiHealth, submitTurnOffline, submitTurnServer } from "./api";
import { ChatMessage, type ChatMsg } from "./components/ChatMessage";
import { Composer } from "./components/Composer";
import { ConceptCardModal } from "./components/ConceptCardModal";
import { Dashboard } from "./components/Dashboard";
import { Footer } from "./components/Footer";
import { Header, type Theme, type WorkspaceTab } from "./components/Header";
import { PracticeMode } from "./components/PracticeMode";
import { ProblemCard } from "./components/ProblemCard";
import { ProblemPicker } from "./components/ProblemPicker";
import { SolutionTable } from "./components/SolutionTable";
import { StatusStrip } from "./components/StatusStrip";
import { SummaryCard } from "./components/SummaryCard";
import { ToastStack, type Toast } from "./components/Toast";
import { Visualizer } from "./components/Visualizer";
import { GlassCard } from "./components/ui/GlassCard";
import { GradientButton } from "./components/ui/GradientButton";
import { TutorTypingSkeleton } from "./components/ui/Skeleton";
import { StatusBadge } from "./components/ui/StatusBadge";
import { Tooltip } from "./components/ui/Tooltip";
import {
  clearProgress,
  getSolvedProblemIds,
  loadProgress,
  recordSession,
  saveProgress,
  type CompletedSession,
  type ProgressData,
} from "./engine/progressStore";
import { describeAiFailure, isAiDegraded, shortAiLabel } from "./shared/aiStatus";
import { CONCEPT_CARD, MAX_HINTS, MAX_TURNS } from "./shared/conceptCard";
import { DEFAULT_PROBLEM, PROBLEM_BANK, type PracticeProblem } from "./shared/problems";
import type { TraceResult } from "./shared/trace";
import type {
  ActiveProblem,
  AiStatus,
  ApiResponse,
  MisconceptionTag,
  SummaryPayload,
  TutorState,
} from "./shared/types";

interface Counters {
  turn: number;
  maxTurns: number;
  hintsGiven: number;
  maxHints: number;
  clarificationUsed: boolean;
  status: "active" | "complete";
}

const INITIAL_COUNTERS: Counters = {
  turn: 1,
  maxTurns: MAX_TURNS,
  hintsGiven: 0,
  maxHints: MAX_HINTS,
  clarificationUsed: false,
  status: "active",
};

function buildWelcomeMessage(problem: PracticeProblem, id: number): ChatMsg {
  return {
    id,
    role: "tutor",
    kind: "welcome",
    text: `Welcome! I'm your Binary Search learning companion. Let's work through target ${problem.target} in the sorted array (n = ${problem.array.length}).\n\nShare your trace: initial low and high, each middle index you inspect with its value, how low/high update, your final outcome (index or not present), and how many middle elements you checked.\n\nProse, bullets, arrow notation, or tables all work — you have ${MAX_TURNS} turns, ${MAX_HINTS} progressive hints, and 1 clarifying question.`,
  };
}

function toActiveProblem(problem: PracticeProblem): ActiveProblem {
  return {
    id: problem.id,
    title: problem.title,
    array: [...problem.array],
    target: problem.target,
  };
}

function getInitialTheme(): Theme {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
  }
  return "dark";
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("tutor");
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [conceptCardOpen, setConceptCardOpen] = useState(false);

  // Per-mode active problems (Visualizer defaults to Quick Warm-Up so it doesn't spoil default Tutor run)
  const [tutorProblem, setTutorProblem] = useState<PracticeProblem>(DEFAULT_PROBLEM);
  const [visualizerProblem, setVisualizerProblem] = useState<PracticeProblem>(PROBLEM_BANK[1] ?? DEFAULT_PROBLEM);
  const [practiceProblem, setPracticeProblem] = useState<PracticeProblem>(PROBLEM_BANK[1] ?? DEFAULT_PROBLEM);

  // Local-only learning progress store (zero PII, zero external analytics)
  const [progress, setProgress] = useState<ProgressData>(() => loadProgress());
  const solvedIds = useMemo(() => getSolvedProblemIds(progress), [progress]);

  // AI Tutor run state
  const idRef = useRef(1);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [buildWelcomeMessage(DEFAULT_PROBLEM, 0)]);
  const [token, setToken] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const offlineStateRef = useRef<TutorState | null>(null);
  const [counters, setCounters] = useState<Counters>(INITIAL_COUNTERS);
  const [solution, setSolution] = useState<TraceResult | null>(null);
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [recheckingAi, setRecheckingAi] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const tutorMisconceptionsRef = useRef<Exclude<MisconceptionTag, null>[]>([]);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem("alc_theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const pushToast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = idRef.current++;
    setToasts((ts) => [...ts.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 5200);
  }, []);

  const handleRecordSession = useCallback(
    (entry: Omit<CompletedSession, "id" | "completedAt">) => {
      setProgress((prev) => {
        const next = recordSession(prev, entry);
        saveProgress(next);
        return next;
      });
    },
    [],
  );

  const handleResetProgress = useCallback(() => {
    setProgress(clearProgress());
    pushToast("Local learning progress cleared.", "info");
  }, [pushToast]);

  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, solution, summary, loading]);

  const applyResponse = useCallback(
    (data: ApiResponse, newToken: string | null, problemForRun: PracticeProblem) => {
      if (newToken !== null) setToken(newToken);
      setCounters({
        turn: data.counters.turn,
        maxTurns: data.counters.maxTurns,
        hintsGiven: data.counters.hintsGiven,
        maxHints: data.counters.maxHints,
        clarificationUsed: data.counters.clarificationUsed,
        status: data.counters.status,
      });

      if (data.misconceptionTag) {
        if (!tutorMisconceptionsRef.current.includes(data.misconceptionTag)) {
          tutorMisconceptionsRef.current = [...tutorMisconceptionsRef.current, data.misconceptionTag];
        }
      }

      setMessages((ms) => [
        ...ms,
        {
          id: idRef.current++,
          role: "tutor",
          kind: data.tutor.kind,
          text: data.tutor.text,
          misconceptionTag: data.misconceptionTag ?? null,
        },
      ]);
      if (data.solution) setSolution(data.solution);
      if (data.summary) setSummary(data.summary);
      if (data.fallbackMode) setFallbackMode(true);
      if (data.ai) setAiStatus(data.ai);

      if (data.counters.status === "complete" && data.summary) {
        const solved = data.tutor.kind === "summary" && data.verdict === "correct";
        if (solved) {
          pushToast(`Great trace! Earned "${data.summary.label}".`, "success");
        }
        handleRecordSession({
          mode: "tutor",
          problemId: problemForRun.id,
          problemTitle: problemForRun.title,
          arrayLength: problemForRun.array.length,
          target: problemForRun.target,
          solvedCorrectly: solved,
          hintsUsed: data.counters.hintsGiven,
          turnsOrAttempts: Math.max(1, data.counters.turn - 1),
          label: data.summary.label,
          misconceptions: tutorMisconceptionsRef.current,
        });
      }
    },
    [handleRecordSession, pushToast],
  );

  const submit = useCallback(
    async (rawMessage: string, showSolution: boolean) => {
      if (loading || counters.status === "complete") return;
      const message = rawMessage;
      const currentProblem = tutorProblem;
      const problemPayload = toActiveProblem(currentProblem);

      setLoading(true);
      setMessages((ms) => [
        ...ms,
        {
          id: idRef.current++,
          role: "learner",
          text: showSolution && !message.trim() ? "(Show solution requested)" : message || "(empty message)",
        },
      ]);

      try {
        if (!offline) {
          let reply = await submitTurnServer({
            message,
            showSolution,
            token,
            problem: problemPayload,
          });
          if (reply.status === 401) {
            pushToast("Session token expired — starting a fresh run for this problem.", "warn");
            setToken(null);
            reply = await submitTurnServer({
              message,
              showSolution,
              token: null,
              problem: problemPayload,
            });
          }
          if (reply.status === 409) {
            pushToast("This run is already complete — click Reset / Start New Run.", "warn");
            setCounters((c) => ({ ...c, status: "complete" }));
            return;
          }
          if (reply.status === 429) {
            pushToast(
              `Rate limit reached — please wait ${reply.data?.retryAfter ?? 60}s before sending again.`,
              "error",
            );
            return;
          }
          if (reply.status === 400 && reply.data?.error === "invalid_problem") {
            pushToast("That problem configuration wasn't valid — try selecting a preset.", "error");
            return;
          }
          if (reply.status !== 200 || !reply.data || !reply.data.ok) {
            throw new Error(reply.data?.error ?? `Request failed (${reply.status})`);
          }
          const data = reply.data;
          setMessages((ms) => {
            const copy = [...ms];
            const last = copy[copy.length - 1];
            if (last?.role === "learner") copy[copy.length - 1] = { ...last, verdict: data.verdict };
            return copy;
          });
          applyResponse(data, data.token ?? null, currentProblem);
        } else {
          const out = await submitTurnOffline(offlineStateRef.current, message, showSolution, problemPayload);
          offlineStateRef.current = out.state;
          setMessages((ms) => {
            const copy = [...ms];
            const last = copy[copy.length - 1];
            if (last?.role === "learner") copy[copy.length - 1] = { ...last, verdict: out.response.verdict };
            return copy;
          });
          applyResponse(out.response, null, currentProblem);
        }
      } catch {
        setOffline(true);
        pushToast("AI server unreachable — switched to offline fallback mode.", "warn");
        try {
          const out = await submitTurnOffline(offlineStateRef.current, message, showSolution, problemPayload);
          offlineStateRef.current = out.state;
          setMessages((ms) => {
            const copy = [...ms];
            const last = copy[copy.length - 1];
            if (last?.role === "learner") copy[copy.length - 1] = { ...last, verdict: out.response.verdict };
            return copy;
          });
          applyResponse(out.response, null, currentProblem);
          setAiStatus({
            provider: "offline",
            model: "rule-based",
            status: "fallback",
            code: "server_unreachable",
            message: describeAiFailure("server_unreachable"),
          });
        } catch (err2) {
          pushToast(
            err2 instanceof Error ? err2.message : "Could not process your turn — please try again.",
            "error",
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [loading, counters.status, tutorProblem, offline, token, applyResponse, pushToast],
  );

  /** Re-read server-side AI configuration (no key ever travels to the browser). */
  const handleRecheckAi = useCallback(async () => {
    if (recheckingAi) return;
    setRecheckingAi(true);
    try {
      const report = await fetchAiHealth(false);
      if (!report?.ai) {
        pushToast("Couldn't reach the AI health endpoint. Fallback mode stays active.", "warn");
        return;
      }
      if (report.ai.configured) {
        // Do not claim a live turn until Gemini actually answers one.
        pushToast(
          `AI key detected server-side (${report.ai.model}). Send a message to verify live Gemini.`,
          "success",
        );
      } else {
        setAiStatus({
          provider: "gemini",
          model: report.ai.model,
          status: "fallback",
          code: "missing_api_key",
          message: describeAiFailure("missing_api_key"),
        });
        pushToast("No server-side AI key detected — verified fallback mode is active.", "warn");
      }
    } finally {
      setRecheckingAi(false);
    }
  }, [recheckingAi, pushToast]);

  // Hint button in AI Tutor sends a normal learner guidance prompt through the real
  // server-side decision engine — strictly respecting the 3-turn & 2-hint limits.
  const handleRequestTutorHint = useCallback(() => {
    if (loading || counters.status === "complete" || counters.hintsGiven >= counters.maxHints) return;
    const prompt =
      counters.hintsGiven === 0
        ? "I am not sure how to find the first mid for this binary search trace — could you guide me?"
        : "I found the first mid comparison, but I'm stuck on how to update low and high next.";
    void submit(prompt, false);
  }, [loading, counters.status, counters.hintsGiven, counters.maxHints, submit]);

  const resetTutorRun = useCallback(
    (nextProblem: PracticeProblem, toastText?: string) => {
      setTutorProblem(nextProblem);
      setMessages([buildWelcomeMessage(nextProblem, idRef.current++)]);
      setToken(null);
      offlineStateRef.current = null;
      tutorMisconceptionsRef.current = [];
      setCounters(INITIAL_COUNTERS);
      setSolution(null);
      setSummary(null);
      setFallbackMode(false);
      setAiStatus(null);
      if (toastText) pushToast(toastText, "info");
    },
    [pushToast],
  );

  const startNewRun = useCallback(() => {
    resetTutorRun(tutorProblem, "New run started — Turn 1/3, Hints 0/2, Clarification ready.");
  }, [resetTutorRun, tutorProblem]);

  const handleSelectTutorProblem = useCallback(
    (problem: PracticeProblem) => {
      resetTutorRun(problem, `Loaded "${problem.title}" — fresh 3-turn tutoring session ready.`);
    },
    [resetTutorRun],
  );

  const handleOpenInVisualizer = useCallback((problem: PracticeProblem) => {
    setVisualizerProblem(problem);
    setActiveTab("visualizer");
  }, []);

  const handleOpenInPractice = useCallback((problem: PracticeProblem) => {
    setPracticeProblem(problem);
    setActiveTab("practice");
  }, []);

  const handleOpenInTutor = useCallback(
    (problem: PracticeProblem) => {
      resetTutorRun(problem, `Ready to trace "${problem.title}" with the AI Tutor.`);
      setActiveTab("tutor");
    },
    [resetTutorRun],
  );

  const runComplete = counters.status === "complete";
  const canReset = counters.turn > 1 || runComplete || messages.length > 1;
  const hintsRemaining = Math.max(0, counters.maxHints - counters.hintsGiven);
  const inspectedMids = solution?.steps.map((s) => s.mid);
  const activeTutorProblemForGuard = !runComplete && counters.turn > 1 ? tutorProblem : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          theme={theme}
          onToggleTheme={toggleTheme}
          sessionCount={progress.sessions.length}
          onOpenConceptCard={() => setConceptCardOpen(true)}
        />

        {/* Main Workspace Container with Smooth Page Transitions */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          <AnimatePresence mode="wait">
            {/* ======================== TAB 1: AI TUTOR WORKSPACE ======================== */}
            {activeTab === "tutor" && (
              <motion.div
                key="tab-tutor"
                id="panel-tutor"
                role="tabpanel"
                aria-labelledby="tab-tutor"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-5"
              >
                <ProblemPicker
                  activeProblem={tutorProblem}
                  onSelectProblem={handleSelectTutorProblem}
                  solvedIds={solvedIds}
                  switchHint="Switching challenges starts a fresh, server-signed 3-turn session."
                />

                <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
                  {/* Left Sticky Learning Control Panel */}
                  <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
                    <ProblemCard
                      problem={tutorProblem}
                      inspectedMids={inspectedMids}
                      revealTargetHighlight={runComplete}
                    />

                    <StatusStrip
                      turn={counters.turn}
                      maxTurns={counters.maxTurns}
                      hintsGiven={counters.hintsGiven}
                      maxHints={counters.maxHints}
                      clarificationUsed={counters.clarificationUsed}
                      status={counters.status}
                      fallbackMode={fallbackMode}
                      aiStatus={aiStatus}
                      onRecheckAi={handleRecheckAi}
                      recheckingAi={recheckingAi}
                    />

                    {/* Compact Concept Checkpoints & Mode Shortcuts */}
                    <GlassCard as="section" aria-labelledby="checkpoints-heading" className="p-4">
                      <h2
                        id="checkpoints-heading"
                        className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: "var(--brand-text)" }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Mastery Checkpoints
                      </h2>
                      <ul
                        className="mt-2.5 space-y-1.5 text-xs leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {CONCEPT_CARD.checkpoints.map((c) => (
                          <li key={c} className="flex items-start gap-2">
                            <span
                              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: "var(--brand)" }}
                              aria-hidden="true"
                            />
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>

                      <div
                        className="mt-3.5 grid grid-cols-2 gap-2 border-t pt-3.5"
                        style={{ borderColor: "var(--border)" }}
                      >
                        <GradientButton
                          variant="secondary"
                          size="xs"
                          leftIcon={<PenTool className="h-3.5 w-3.5" />}
                          onClick={() => handleOpenInPractice(tutorProblem)}
                        >
                          Practice
                        </GradientButton>
                        <GradientButton
                          variant="secondary"
                          size="xs"
                          leftIcon={<PlayCircle className="h-3.5 w-3.5" />}
                          onClick={() => handleOpenInVisualizer(runComplete ? tutorProblem : visualizerProblem)}
                        >
                          Visualizer
                        </GradientButton>
                      </div>
                    </GlassCard>
                  </aside>

                  {/* Right AI Chat Workspace */}
                  <section aria-label="AI Tutor conversation" className="flex min-h-[64vh] flex-col gap-3.5">
                    <GlassCard elevated className="flex flex-1 flex-col overflow-hidden">
                      {/* Workspace Conversation Header */}
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
                        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                            style={{ backgroundImage: "var(--brand-gradient)" }}
                            aria-hidden="true"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold sm:text-sm" style={{ color: "var(--text)" }}>
                              Socratic AI Tutor
                            </p>
                            <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                              {tutorProblem.title} · Target {tutorProblem.target}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Tooltip
                            content={
                              aiStatus?.status === "ok"
                                ? `Gemini live (${aiStatus.model || "server-side"}). All safety guards and signed state are enforced.`
                                : aiStatus?.message ??
                                  "Gemini AI with server-side key protection and signed session state."
                            }
                          >
                            <StatusBadge
                              tone={isAiDegraded(aiStatus) ? "amber" : "emerald"}
                              dot
                              icon={
                                !isAiDegraded(aiStatus) ? (
                                  <ShieldCheck className="h-3 w-3" />
                                ) : undefined
                              }
                            >
                              {shortAiLabel(aiStatus)}
                            </StatusBadge>
                          </Tooltip>
                          {canReset && (
                            <GradientButton
                              variant="ghost"
                              size="xs"
                              leftIcon={<RotateCcw className="h-3 w-3" />}
                              onClick={startNewRun}
                            >
                              New Run
                            </GradientButton>
                          )}
                        </div>
                      </div>

                      {/* Messages Log */}
                      <div
                        ref={chatRef}
                        role="log"
                        aria-live="polite"
                        aria-label="Conversation with the AI tutor"
                        className="flex min-h-[42vh] max-h-[60vh] flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5"
                      >
                        {messages.map((m) => (
                          <ChatMessage key={m.id} msg={m} />
                        ))}

                        {loading && <TutorTypingSkeleton />}

                        {solution && (
                          <SolutionTable
                            trace={solution}
                            onAnimateTrace={() => handleOpenInVisualizer(tutorProblem)}
                          />
                        )}

                        {summary && (
                          <SummaryCard
                            summary={summary}
                            onNewRun={startNewRun}
                            onOpenVisualizer={() => handleOpenInVisualizer(tutorProblem)}
                            onOpenDashboard={() => setActiveTab("dashboard")}
                          />
                        )}
                      </div>
                    </GlassCard>

                    {/* Input & Action Console */}
                    <Composer
                      disabled={runComplete}
                      loading={loading}
                      hintsRemaining={hintsRemaining}
                      canReset={canReset}
                      onSubmit={submit}
                      onRequestHint={handleRequestTutorHint}
                      onReset={startNewRun}
                    />

                    {runComplete && !summary && (
                      <GradientButton
                        variant="primary"
                        size="sm"
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={startNewRun}
                        className="self-start"
                      >
                        Start New Run
                      </GradientButton>
                    )}
                  </section>
                </div>
              </motion.div>
            )}

            {/* ======================== TAB 2: VISUALIZER ======================== */}
            {activeTab === "visualizer" && (
              <motion.div
                key="tab-visualizer"
                id="panel-visualizer"
                role="tabpanel"
                aria-labelledby="tab-visualizer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Visualizer
                  problem={visualizerProblem}
                  onChangeProblem={setVisualizerProblem}
                  activeTutorProblem={activeTutorProblemForGuard}
                  onTryInPractice={handleOpenInPractice}
                  solvedIds={solvedIds}
                />
              </motion.div>
            )}

            {/* ======================== TAB 3: PRACTICE MODE ======================== */}
            {activeTab === "practice" && (
              <motion.div
                key="tab-practice"
                id="panel-practice"
                role="tabpanel"
                aria-labelledby="tab-practice"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <PracticeMode
                  problem={practiceProblem}
                  onChangeProblem={setPracticeProblem}
                  onSessionComplete={handleRecordSession}
                  onOpenVisualizer={handleOpenInVisualizer}
                  onOpenTutor={handleOpenInTutor}
                  solvedIds={solvedIds}
                />
              </motion.div>
            )}

            {/* ======================== TAB 4: DASHBOARD ======================== */}
            {activeTab === "dashboard" && (
              <motion.div
                key="tab-dashboard"
                id="panel-dashboard"
                role="tabpanel"
                aria-labelledby="tab-dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Dashboard
                  progress={progress}
                  onResetProgress={handleResetProgress}
                  onJumpToMode={(mode) => setActiveTab(mode)}
                  onLaunchChallenge={handleOpenInPractice}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <Footer onNavigate={setActiveTab} />

        <ConceptCardModal open={conceptCardOpen} onClose={() => setConceptCardOpen(false)} />
        <ToastStack toasts={toasts} />
      </div>
    </MotionConfig>
  );
}
