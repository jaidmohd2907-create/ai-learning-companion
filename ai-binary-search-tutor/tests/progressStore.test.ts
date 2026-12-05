import { describe, expect, it } from "vitest";
import {
  computeAchievements,
  computeDashboardStats,
  computeOverallUnderstanding,
  emptyProgress,
  getSolvedProblemIds,
  parseProgressJson,
  recordSession,
} from "../src/engine/progressStore";

describe("progressStore (Learning Dashboard — local-only, zero PII)", () => {
  it("computes empty dashboard stats cleanly", () => {
    const stats = computeDashboardStats(emptyProgress());
    expect(stats.problemsAttempted).toBe(0);
    expect(stats.correctAnswers).toBe(0);
    expect(stats.hintsUsed).toBe(0);
    expect(stats.understandingLevel).toBe("Not Started");
    expect(stats.completedSessions).toBe(0);
  });

  it("aggregates tutor and practice sessions accurately", () => {
    let p = emptyProgress();
    p = recordSession(p, {
      mode: "tutor",
      problemId: "classic-31",
      problemTitle: "Classic Trace",
      arrayLength: 9,
      target: 31,
      solvedCorrectly: false,
      hintsUsed: 2,
      turnsOrAttempts: 3,
      label: "Getting Started",
      misconceptions: ["linear_scan"],
      completedAt: 1000,
    });
    p = recordSession(p, {
      mode: "practice",
      problemId: "warmup-14",
      problemTitle: "Quick Warm-Up",
      arrayLength: 7,
      target: 14,
      solvedCorrectly: true,
      hintsUsed: 1,
      turnsOrAttempts: 4,
      label: "Developing",
      misconceptions: ["wrong_mid"],
      completedAt: 2000,
    });
    p = recordSession(p, {
      mode: "tutor",
      problemId: "classic-31",
      problemTitle: "Classic Trace",
      arrayLength: 9,
      target: 31,
      solvedCorrectly: true,
      hintsUsed: 0,
      turnsOrAttempts: 1,
      label: "Demonstrated Understanding",
      misconceptions: [],
      completedAt: 3000,
    });

    const stats = computeDashboardStats(p);
    expect(stats.problemsAttempted).toBe(3);
    expect(stats.correctAnswers).toBe(2);
    expect(stats.hintsUsed).toBe(3);
    expect(stats.completedSessions).toBe(3);
    expect(stats.tutorSessions).toBe(2);
    expect(stats.practiceSessions).toBe(1);
    expect(stats.distinctProblemsSolved).toBe(2);
    expect(stats.labelCounts).toEqual({
      "Demonstrated Understanding": 1,
      Developing: 1,
      "Getting Started": 1,
    });
    expect(stats.misconceptionCounts).toEqual({ linear_scan: 1, wrong_mid: 1 });
    // Average of [2, 1, 0] = 1.0 -> Developing
    expect(stats.understandingLevel).toBe("Developing");
  });

  it("reflects recent mastery growth in overall understanding level", () => {
    let p = emptyProgress();
    // Early struggles
    p = recordSession(p, {
      mode: "tutor",
      problemId: "p1",
      problemTitle: "P1",
      arrayLength: 9,
      target: 31,
      solvedCorrectly: false,
      hintsUsed: 2,
      turnsOrAttempts: 3,
      label: "Getting Started",
      misconceptions: [],
    });
    // Followed by 5 strong sessions
    for (let i = 0; i < 5; i++) {
      p = recordSession(p, {
        mode: "practice",
        problemId: `p-${i}`,
        problemTitle: `P ${i}`,
        arrayLength: 9,
        target: 14,
        solvedCorrectly: true,
        hintsUsed: 0,
        turnsOrAttempts: 3,
        label: "Demonstrated Understanding",
        misconceptions: [],
      });
    }
    expect(computeOverallUnderstanding(p.sessions)).toBe("Demonstrated Understanding");
  });

  it("parseProgressJson handles corrupt or invalid payloads gracefully", () => {
    expect(parseProgressJson(null)).toEqual(emptyProgress());
    expect(parseProgressJson("not json {{")).toEqual(emptyProgress());
    expect(parseProgressJson(JSON.stringify({ version: 99, sessions: [] }))).toEqual(emptyProgress());

    const valid = recordSession(emptyProgress(), {
      mode: "tutor",
      problemId: "classic-31",
      problemTitle: "Classic",
      arrayLength: 9,
      target: 31,
      solvedCorrectly: true,
      hintsUsed: 0,
      turnsOrAttempts: 1,
      label: "Demonstrated Understanding",
      misconceptions: [],
      completedAt: 12345,
    });
    const roundTripped = parseProgressJson(JSON.stringify(valid));
    expect(roundTripped.sessions.length).toBe(1);
    expect(roundTripped.sessions[0].problemId).toBe("classic-31");
  });

  it("computeAchievements starts all locked with 0 sessions (never fake progress) and unlocks from real sessions", () => {
    const initial = computeAchievements(emptyProgress());
    expect(initial.length).toBe(6);
    expect(initial.every((a) => !a.unlocked && a.current === 0)).toBe(true);

    let p = emptyProgress();
    p = recordSession(p, {
      mode: "tutor",
      problemId: "classic-31",
      problemTitle: "Classic",
      arrayLength: 9,
      target: 31,
      solvedCorrectly: true,
      hintsUsed: 0,
      turnsOrAttempts: 1,
      label: "Demonstrated Understanding",
      misconceptions: [],
    });
    p = recordSession(p, {
      mode: "practice",
      problemId: "absent-20",
      problemTitle: "Absent Target",
      arrayLength: 9,
      target: 20,
      solvedCorrectly: true,
      hintsUsed: 1,
      turnsOrAttempts: 5,
      label: "Developing",
      misconceptions: [],
    });
    p = recordSession(p, {
      mode: "practice",
      problemId: "warmup-14",
      problemTitle: "Quick Warm-Up",
      arrayLength: 7,
      target: 14,
      solvedCorrectly: true,
      hintsUsed: 0,
      turnsOrAttempts: 3,
      label: "Demonstrated Understanding",
      misconceptions: [],
    });

    const solvedIds = getSolvedProblemIds(p);
    expect(solvedIds.size).toBe(3);
    expect(solvedIds.has("absent-20")).toBe(true);

    const achs = computeAchievements(p);
    const byId = Object.fromEntries(achs.map((a) => [a.id, a]));
    expect(byId["first-session"].unlocked).toBe(true);
    expect(byId["zero-hint-mastery"].unlocked).toBe(true);
    expect(byId["dual-mode"].unlocked).toBe(true);
    expect(byId["edge-explorer"].unlocked).toBe(true);
    expect(byId["three-challenges"].unlocked).toBe(true);
    expect(byId["five-sessions"].unlocked).toBe(false);
    expect(byId["five-sessions"].current).toBe(3);
  });
});
