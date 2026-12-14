import { useState } from "react";
import { repo } from "../../core/repositories";
import type { Level } from "../../core/types";
import { loadGrammarTests } from "../../data/bank";
import { sample } from "../../shared/assessment-engine/engine";
import { QuizRunner } from "../../shared/assessment-engine/QuizRunner";

const GRAMMAR_LEVELS: Level[] = ["A2", "B1", "B2", "C1"];

export default function GrammarQuizPage() {
  const [level, setLevel] = useState<Level>("B1");
  const [count, setCount] = useState(10);
  return (
    <QuizRunner
      config={{
        titleFa: "آزمون گرامر",
        titleEn: "Grammar Quiz",
        descriptionFa: "سؤال چندگزینه‌ای، جای‌خالی و تصحیح خطا با پاسخ تایپی؛ تاریخچه‌اش جدا از آزمون واژگان است.",
        accent: "mint",
        setup: (
          <>
            <div className="chip-row" role="group" aria-label="سطح آزمون">
              {GRAMMAR_LEVELS.map((l) => (
                <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="chip-row" role="group" aria-label="تعداد سؤال">
              {[10, 20].map((n) => (
                <button key={n} className="chip" aria-pressed={count === n} onClick={() => setCount(n)}>
                  {n} سؤال
                </button>
              ))}
            </div>
          </>
        ),
        buildQuestions: async () =>
          sample((await loadGrammarTests()).filter((q) => q.level === level), count),
        loadHistory: () => repo.grammarAttempts(),
        saveAttempt: (attempt) => repo.addGrammarAttempt(attempt),
        promptLabel: (q) =>
          q.typed ? `Correct the mistake: ${q.prompt}` : q.prompt,
      }}
    />
  );
}
