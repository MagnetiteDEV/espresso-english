import type { QuizAttemptRecord, QuizQuestion } from "../../core/types";

export interface AnswerResult {
  questionId: string;
  sourceId: string;
  correct: boolean;
}

/**
 * Normalize a typed answer for comparison: trim, collapse inner spaces,
 * ignore case and a single final period. Used by error-correction
 * questions, whose correct answer is the full corrected sentence.
 */
export function normalizeTypedAnswer(text: string): string {
  return text.replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ")
    .replace(/ ,/g, ",").replace(/\.$/, "").toLowerCase();
}

export function isCorrect(question: QuizQuestion, answer: number | string | null): boolean {
  if (answer === null) return false;
  if (question.typed) {
    return typeof answer === "string" &&
      normalizeTypedAnswer(answer) === normalizeTypedAnswer(question.answerText);
  }
  return answer === question.correctIndex;
}

export function scoreAnswers(
  questions: QuizQuestion[],
  answers: (number | string | null)[],
): {
  score: number;
  total: number;
  results: AnswerResult[];
  wrongSourceIds: string[];
} {
  const results = questions.map((question, i) => ({
    questionId: question.id,
    sourceId: question.id,
    correct: isCorrect(question, answers[i] ?? null),
  }));
  return {
    score: results.filter((r) => r.correct).length,
    total: questions.length,
    results,
    wrongSourceIds: results.filter((r) => !r.correct).map((r) => r.sourceId),
  };
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Random sample of n items (or all, shuffled, when the bank is smaller). */
export function sample<T>(items: T[], n: number, random: () => number = Math.random): T[] {
  return shuffle(items, random).slice(0, Math.min(n, items.length));
}

/**
 * Shuffle a question's options so the correct answer is not always in the
 * bank's original position. Tracks the correct index through the shuffle
 * (not by text lookup, so duplicate option texts stay correct).
 */
export function shuffleOptions(q: QuizQuestion, random: () => number = Math.random): QuizQuestion {
  if (q.typed || q.options.length < 2) return q;
  const order = shuffle(q.options.map((_, i) => i), random);
  return {
    ...q,
    options: order.map((i) => q.options[i]!),
    correctIndex: order.indexOf(q.correctIndex),
  };
}

/**
 * Question IDs still unresolved: wrong in some attempt and not answered
 * correctly in any later attempt. Attempts without correctIds (recorded
 * before v0.5) simply never resolve anything.
 */
export function unresolvedWrongIds(attempts: QuizAttemptRecord[]): Set<string> {
  const open = new Set<string>();
  for (const a of [...attempts].sort((x, y) => x.createdAt - y.createdAt)) {
    a.correctIds?.forEach((id) => open.delete(id));
    a.wrongSourceIds.forEach((id) => open.add(id));
  }
  return open;
}
