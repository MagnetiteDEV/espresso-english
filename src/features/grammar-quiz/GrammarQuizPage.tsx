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
        title: "Grammar Quiz",
        description: "Multiple choice, gap-fill, and typed error-correction questions; its history is separate from the Vocabulary Quiz.",
        accent: "mint",
        setup: (
          <>
            <div className="chip-row" role="group" aria-label="Quiz level">
              {GRAMMAR_LEVELS.map((l) => (
                <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="chip-row" role="group" aria-label="Number of questions">
              {[10, 20].map((n) => (
                <button key={n} className="chip" aria-pressed={count === n} onClick={() => setCount(n)}>
                  {n} questions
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
