import { useState } from "react";
import { repo } from "../../core/repositories";
import { LEVELS, levelLabel, type Level } from "../../core/types";
import { loadVocabTests } from "../../data/bank";
import { sample } from "../../shared/assessment-engine/engine";
import { QuizRunner } from "../../shared/assessment-engine/QuizRunner";

export default function VocabularyQuizPage() {
  const [level, setLevel] = useState<Level>("A1");
  const [count, setCount] = useState(10);
  return (
    <QuizRunner
      config={{
        title: "Vocabulary Quiz",
        description: "Questions are sampled at random from the vocabulary test bank for the chosen level; its history is separate from the Grammar Quiz.",
        accent: "lavender",
        setup: (
          <>
            <div className="chip-row" role="group" aria-label="Quiz level">
              {LEVELS.map((l) => (
                <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
                  {levelLabel(l)}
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
        buildQuestions: async () => sample(await loadVocabTests(level), count),
        loadHistory: () => repo.vocabularyAttempts(),
        saveAttempt: (attempt) => repo.addVocabularyAttempt(attempt),
        promptLabel: (q) => {
          // Gap-fill items can have several correct words; show the Persian
          // meaning from the explanation as a hint (bidi-isolated).
          const hint = q.type === "gap_fill" ? q.explanationFa.match(/«([^»]+)»/)?.[1] : undefined;
          return hint ? `${q.prompt} (\u2067${hint}\u2069)` : q.prompt;
        },
      }}
    />
  );
}
