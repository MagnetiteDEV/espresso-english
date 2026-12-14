import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { QuizAttemptRecord, QuizQuestion } from "../../core/types";
import { formatNumber, LoadingState, ProgressBar, TranslationFa } from "../../design-system/components";
import { isCorrect, scoreAnswers, shuffleOptions } from "./engine";

export interface QuizRunnerConfig {
  title: string;
  description: string;
  accent: "lavender" | "mint" | "pink";
  /** Level/count selectors rendered on the start screen by the feature. */
  setup?: ReactNode;
  startDisabled?: boolean;
  buildQuestions: () => Promise<QuizQuestion[]>;
  loadHistory: () => Promise<QuizAttemptRecord[]>;
  saveAttempt: (attempt: Omit<QuizAttemptRecord, "id">) => Promise<unknown>;
  promptLabel: (question: QuizQuestion) => string;
}

type Phase = "start" | "running" | "done";
type Answer = number | string | null;

/**
 * Shared quiz mechanism (start / question / result / history), including
 * typed error-correction questions. Each quiz feature supplies its own
 * config, questions, history and storage; features never import each
 * other's internals.
 */
export function QuizRunner({ config }: { config: QuizRunnerConfig }) {
  const [phase, setPhase] = useState<Phase>("start");
  const [history, setHistory] = useState<QuizAttemptRecord[] | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [current, setCurrent] = useState<Answer>(null);
  const [typedText, setTypedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const savedRef = useRef(false);
  const startedAtRef = useRef(0);

  useEffect(() => {
    config.loadHistory().then(setHistory).catch(() => setHistory([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start() {
    setLoading(true);
    setLoadError(null);
    try {
      const qs = (await config.buildQuestions()).map((q) => shuffleOptions(q));
      if (qs.length === 0) throw new Error("empty");
      setQuestions(qs);
      setAnswers(Array(qs.length).fill(null));
      setIndex(0);
      setCurrent(null);
      setTypedText("");
      setSaveError(null);
      savedRef.current = false;
      startedAtRef.current = Date.now();
      setPhase("running");
    } catch {
      setLoadError(
        "Could not load the questions for this quiz. If you are offline, this level has not been saved on this device yet; open it once with an internet connection.",
      );
    } finally {
      setLoading(false);
    }
  }

  const question = questions[index];

  async function next() {
    if (current === null || !question) return;
    const nextAnswers = [...answers];
    nextAnswers[index] = current;
    setAnswers(nextAnswers);
    setCurrent(null);
    setTypedText("");
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      return;
    }
    setPhase("done");
    if (!savedRef.current) {
      savedRef.current = true;
      const result = scoreAnswers(questions, nextAnswers);
      try {
        await config.saveAttempt({
          score: result.score,
          total: result.total,
          wrongSourceIds: result.wrongSourceIds,
          correctIds: result.results.filter((r) => r.correct).map((r) => r.sourceId),
          createdAt: Date.now(),
          durationMs: Date.now() - startedAtRef.current,
        });
        setHistory(await config.loadHistory());
      } catch {
        setSaveError("The result on screen is correct, but saving this attempt to the database failed.");
      }
    }
  }

  if (phase === "start") {
    return (
      <>
        <div className="page-head"><h1>{config.title}</h1></div>
        <p className="lead">{config.description}</p>
        <section className={`card ${config.accent}`} style={{ marginBottom: 14 }}>
          <h2>Start {config.title}</h2>
          {config.setup}
          <p className="muted">After each answer you will see an explanation, and the result is saved to this quiz's history.</p>
          {loadError && <p role="alert">{loadError}</p>}
          <button className="btn primary" disabled={loading || config.startDisabled} onClick={() => void start()}>
            {loading ? "Loading questions…" : "Start Quiz"}
          </button>
        </section>
        <section className="card">
          <h3>{config.title} History</h3>
          {history === null ? <LoadingState /> : history.length === 0 ? (
            <p className="muted">No attempts recorded for this quiz yet.</p>
          ) : (
            <ul className="tight">
              {history.map((attempt) => (
                <li key={attempt.id ?? attempt.createdAt}>
                  {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(attempt.createdAt))} — {formatNumber(attempt.score)} of {formatNumber(attempt.total)} correct
                  {attempt.durationMs ? ` · ${formatNumber(Math.round(attempt.durationMs / 1000))} seconds` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    );
  }

  if (phase === "done") {
    const result = scoreAnswers(questions, answers);
    const wrong = questions.filter((q) => result.wrongSourceIds.includes(q.id));
    return (
      <>
        <div className="page-head"><h1>{config.title} Result</h1></div>
        <section className={`card ${config.accent}`} style={{ marginBottom: 14 }}>
          <h2>{formatNumber(result.score)} of {formatNumber(result.total)} correct</h2>
          <ProgressBar value={result.total ? (result.score / result.total) * 100 : 0} label="Quiz score" />
          {saveError && <p role="alert">{saveError}</p>}
        </section>
        {wrong.length > 0 ? (
          <section className="card">
            <h3>Mistakes to review</h3>
            <ul className="tight">
              {wrong.map((q) => (
                <li key={q.id}>
                  <span>{q.sourceRef}</span>
                  <TranslationFa className="muted">{q.explanationFa}</TranslationFa>
                </li>
              ))}
            </ul>
            <Link className="btn" to="/review">Go to Review</Link>
          </section>
        ) : (
          <section className="card mint"><h3>All answers were correct.</h3></section>
        )}
        <div className="card-actions" style={{ marginTop: 14 }}>
          <button className="btn primary" onClick={() => void start()}>Try Again</button>
          <button className="btn" onClick={() => setPhase("start")}>Quiz History</button>
        </div>
      </>
    );
  }

  if (!question) return null;
  const answered = current !== null;
  const correct = answered && isCorrect(question, current);
  return (
    <>
      <div className="page-head">
        <h1>{config.title}</h1>
        <span className="badge">{formatNumber(index + 1)} of {formatNumber(questions.length)} · {question.level === "IELTS" ? "IELTS Vocabulary" : question.level}</span>
      </div>
      <ProgressBar value={(index / questions.length) * 100} label="Quiz progress" />
      <section className="card" style={{ marginTop: 14 }}>
        <h2 dir={question.promptDir} lang={question.promptDir === "rtl" ? "fa" : "en"}>
          {config.promptLabel(question)}
        </h2>
        {question.typed ? (
          <div style={{ marginTop: 14 }}>
            <p className="muted">Type the full corrected sentence:</p>
            <input
              className="search" dir="ltr" lang="en" type="text" value={typedText}
              disabled={answered} aria-label="Typed answer"
              placeholder="Type the corrected sentence…"
              onChange={(e) => setTypedText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && typedText.trim() && !answered) setCurrent(typedText); }}
            />
            {!answered && (
              <button className="btn" disabled={!typedText.trim()} onClick={() => setCurrent(typedText)}>
                Check Answer
              </button>
            )}
          </div>
        ) : (
          <div style={{ marginTop: 14 }}>
            {question.options.map((option, i) => {
              const cls = answered
                ? i === question.correctIndex ? "option correct" : i === current ? "option wrong" : "option"
                : "option";
              return (
                <button key={`${option}-${i}`} className={cls} dir="auto" disabled={answered}
                  onClick={() => setCurrent(i)} aria-pressed={current === i}>
                  {option}
                </button>
              );
            })}
          </div>
        )}
        {answered && (
          <div className="feedback" role="status">
            <strong>{correct ? "Correct." : "Not correct."}</strong>
            {!correct && question.typed && (
              <p style={{ margin: "4px 0 0" }}>{question.answerText}</p>
            )}
            <TranslationFa>{question.explanationFa}</TranslationFa>
          </div>
        )}
        <button className="btn primary" disabled={!answered} onClick={() => void next()}>
          {index + 1 < questions.length ? "Next Question" : "See Result"}
        </button>
      </section>
    </>
  );
}
