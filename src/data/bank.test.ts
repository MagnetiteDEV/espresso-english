import { describe, expect, it } from "vitest";
import type {
  ContentManifest,
  GrammarCard,
  Level,
  QuizQuestion,
  VocabularyEntry,
  WritingBank,
} from "../core/types";
import { LEVELS } from "../core/types";
import {
  isCorrect,
  normalizeTypedAnswer,
  sample,
  scoreAnswers,
} from "../shared/assessment-engine/engine";

// Eager-glob the generated bank so the test validates the exact JSON the
// app ships, without needing Node type definitions.
const modules = import.meta.glob("../../public/data/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;
const read = <T,>(name: string): T => {
  const hit = modules[`../../public/data/${name}`];
  if (!hit) throw new Error(`missing generated data file: ${name}`);
  return hit as T;
};

describe("imported IELTS bank (public/data)", () => {
  const manifest = read<ContentManifest>("manifest.json");

  it("manifest totals match the validated bank composition", () => {
    expect(manifest.counts.vocabulary).toEqual({
      A1: 700, A2: 619, B1: 651, B2: 762, C1: 717, C2: 667, IELTS: 351,
    });
    expect(manifest.counts.vocabularyTotal).toBe(4467);
    expect(manifest.counts.grammarCards).toBe(140);
    expect(manifest.counts.vocabTestsTotal).toBe(1160);
    expect(manifest.counts.grammarTests).toBe(420);
    expect(manifest.counts.writingPrompts).toBe(105);
  });

  it("vocabulary files: counts, unique ids/words, IELTS track has no CEFR level", () => {
    const ids = new Set<string>();
    const words = new Set<string>();
    for (const level of LEVELS) {
      const rows = read<VocabularyEntry[]>(`vocabulary-${level.toLowerCase()}.json`);
      expect(rows).toHaveLength(manifest.counts.vocabulary[level]);
      for (const row of rows) {
        expect(row.level).toBe(level);
        expect(ids.has(row.id)).toBe(false);
        ids.add(row.id);
        words.add(row.word.toLowerCase());
      }
    }
    expect(ids.size).toBe(4467);
    expect(words.size).toBe(4467);
  });

  it("grammar cards: 140 cards, 20 categories, 3 split examples each", () => {
    const cards = read<GrammarCard[]>("grammar-cards.json");
    expect(cards).toHaveLength(140);
    expect(new Set(cards.map((c) => c.category)).size).toBe(20);
    expect(new Set(cards.map((c) => c.id)).size).toBe(140);
    for (const card of cards) {
      expect(card.examples).toHaveLength(3);
      for (const ex of card.examples) {
        expect(ex.en.length).toBeGreaterThan(0);
        expect(ex.fa.length).toBeGreaterThan(0);
      }
    }
  });

  it("vocab tests: answer always inside 4 options", () => {
    let total = 0;
    for (const level of LEVELS) {
      const rows = read<QuizQuestion[]>(`vocab-tests-${level.toLowerCase()}.json`);
      expect(rows).toHaveLength(manifest.counts.vocabTests[level]);
      total += rows.length;
      for (const q of rows) {
        expect(q.options).toHaveLength(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(4);
        expect(q.typed).toBe(false);
      }
    }
    expect(total).toBe(1160);
  });

  it("grammar tests: MCQ/gap-fill have answers in options; error-correction is typed", () => {
    const rows = read<QuizQuestion[]>("grammar-tests.json");
    expect(rows).toHaveLength(420);
    const byType = new Map<string, number>();
    for (const q of rows) {
      byType.set(q.type, (byType.get(q.type) ?? 0) + 1);
      if (q.type === "error_correction") {
        expect(q.typed).toBe(true);
        expect(q.options).toHaveLength(0);
        expect(q.answerText.length).toBeGreaterThan(0);
      } else {
        expect(q.options).toHaveLength(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(4);
      }
    }
    expect(Object.fromEntries(byType)).toEqual({
      mcq: 180, gap_fill: 140, error_correction: 100,
    });
  });

  it("writing bank: prompts/types/phrases/bands, [] normalized away", () => {
    const writing = read<WritingBank>("writing.json");
    expect(writing.prompts).toHaveLength(105);
    expect(writing.types).toHaveLength(14);
    expect(writing.phrases).toHaveLength(96);
    expect(writing.bandDescriptors).toHaveLength(5);
    expect(writing.prompts.some((p) => p.dataOrBullets === "[]")).toBe(false);
    const tasks = new Map<string, number>();
    for (const p of writing.prompts) tasks.set(p.task, (tasks.get(p.task) ?? 0) + 1);
    expect(Object.fromEntries(tasks)).toEqual({
      "Task 1 Academic": 30, "Task 1 General": 15, "Task 2": 60,
    });
  });
});

describe("typed answer normalization", () => {
  it("ignores case, extra spaces and final period", () => {
    expect(normalizeTypedAnswer("  Technology   makes it easier. "))
      .toBe("technology makes it easier");
    expect(normalizeTypedAnswer("She goes to school"))
      .toBe(normalizeTypedAnswer("she goes to school."));
  });

  it("scores typed and MCQ questions together", () => {
    const questions: QuizQuestion[] = [
      {
        id: "gt-1", sourceId: "1", type: "error_correction", level: "B1" as Level,
        prompt: "Technology make it easier.", promptDir: "ltr", options: [],
        correctIndex: -1, answerText: "Technology makes it easier.", typed: true,
        explanationFa: "", sourceRef: "Present simple",
      },
      {
        id: "gt-2", sourceId: "2", type: "mcq", level: "B1" as Level,
        prompt: "She ___ English.", promptDir: "ltr",
        options: ["study", "studies"], correctIndex: 1, answerText: "",
        typed: false, explanationFa: "", sourceRef: "Present simple",
      },
    ];
    expect(isCorrect(questions[0]!, "technology makes it easier")).toBe(true);
    expect(isCorrect(questions[0]!, "Technology make it easier.")).toBe(false);
    const result = scoreAnswers(questions, ["Technology makes it easier", 0]);
    expect(result.score).toBe(1);
    expect(result.wrongSourceIds).toEqual(["gt-2"]);
  });

  it("sample returns distinct items capped at bank size", () => {
    const picked = sample([1, 2, 3, 4, 5], 3, () => 0.42);
    expect(new Set(picked).size).toBe(3);
    expect(sample([1, 2], 10)).toHaveLength(2);
  });
});
