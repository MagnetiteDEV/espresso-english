import { describe, expect, it } from "vitest";
import type { QuizAttemptRecord, QuizQuestion } from "../../core/types";
import { normalizeTypedAnswer, shuffleOptions, unresolvedWrongIds } from "./engine";

const question = (over: Partial<QuizQuestion> = {}): QuizQuestion => ({
  id: "q1", sourceId: "q1", type: "mcq", level: "A1", prompt: "p", promptDir: "ltr",
  options: ["a", "b", "c", "d"], correctIndex: 2, answerText: "", typed: false,
  explanationFa: "", sourceRef: "w", ...over,
});

describe("shuffleOptions", () => {
  it("keeps the correct option text at the new correctIndex", () => {
    for (let i = 0; i < 50; i++) {
      const q = shuffleOptions(question());
      expect([...q.options].sort()).toEqual(["a", "b", "c", "d"]);
      expect(q.options[q.correctIndex]).toBe("c");
    }
  });
  it("tracks index correctly with duplicate option texts", () => {
    // Deterministic shuffle order is [1,2,0]: correct "x" originally at
    // index 0 must land at position 2, not the first "x" (position 0).
    const q = shuffleOptions(question({ options: ["x", "x", "y"], correctIndex: 0 }), () => 0);
    expect(q.options[q.correctIndex]).toBe("x");
    expect(q.correctIndex).toBe(2);
  });
  it("leaves typed questions untouched", () => {
    const typed = question({ typed: true, options: [], correctIndex: -1 });
    expect(shuffleOptions(typed)).toBe(typed);
  });
});

describe("normalizeTypedAnswer", () => {
  it("normalizes curly apostrophes, spacing, commas, final period, case", () => {
    expect(normalizeTypedAnswer("  I don’t  agree ,  Really. ")).toBe("i don't agree, really");
    expect(normalizeTypedAnswer("It‘s fine")).toBe("it's fine");
  });
});

describe("unresolvedWrongIds", () => {
  const attempt = (createdAt: number, wrong: string[], correct?: string[]): QuizAttemptRecord => ({
    score: 0, total: 1, wrongSourceIds: wrong, createdAt,
    ...(correct ? { correctIds: correct } : {}),
  });
  it("resolves a wrong id answered correctly later, regardless of input order", () => {
    const attempts = [attempt(2, [], ["a"]), attempt(1, ["a", "b"])];
    expect([...unresolvedWrongIds(attempts)]).toEqual(["b"]);
  });
  it("re-opens an id answered wrong again after being resolved", () => {
    const attempts = [attempt(1, ["a"]), attempt(2, [], ["a"]), attempt(3, ["a"])];
    expect([...unresolvedWrongIds(attempts)]).toEqual(["a"]);
  });
  it("old attempts without correctIds never resolve", () => {
    expect([...unresolvedWrongIds([attempt(1, ["a"]), attempt(2, [])])]).toEqual(["a"]);
  });
});
