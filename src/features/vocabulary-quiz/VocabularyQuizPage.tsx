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
        titleFa: "آزمون واژگان",
        titleEn: "Vocabulary Quiz",
        descriptionFa: "سؤال‌ها به‌صورت تصادفی از بانک آزمون واژگان همان سطح انتخاب می‌شوند؛ تاریخچه‌اش جدا از آزمون گرامر است.",
        accent: "lavender",
        setup: (
          <>
            <div className="chip-row" role="group" aria-label="سطح آزمون">
              {LEVELS.map((l) => (
                <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
                  {levelLabel(l)}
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
        buildQuestions: async () => sample(await loadVocabTests(level), count),
        loadHistory: () => repo.vocabularyAttempts(),
        saveAttempt: (attempt) => repo.addVocabularyAttempt(attempt),
        promptLabel: (q) => q.prompt,
      }}
    />
  );
}
