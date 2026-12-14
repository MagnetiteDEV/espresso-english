import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { QuizAttemptRecord, QuizQuestion } from "../../core/types";
import { LoadingState, ProgressBar } from "../../design-system/components";
import { isCorrect, scoreAnswers } from "./engine";

export interface QuizRunnerConfig {
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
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
      const qs = await config.buildQuestions();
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
        "بارگذاری سؤال‌های این آزمون ناموفق بود. اگر آفلاینی، این سطح هنوز روی دستگاه ذخیره نشده؛ یک بار با اینترنت بازش کن.",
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
          createdAt: Date.now(),
          durationMs: Date.now() - startedAtRef.current,
        });
        setHistory(await config.loadHistory());
      } catch {
        setSaveError("نتیجه روی صفحه درست است، اما ذخیره تلاش در دیتابیس ناموفق بود.");
      }
    }
  }

  if (phase === "start") {
    return (
      <>
        <div className="page-head"><h1>{config.titleFa}</h1><span className="badge en">{config.titleEn}</span></div>
        <p className="lead">{config.descriptionFa}</p>
        <section className={`card ${config.accent}`} style={{ marginBottom: 14 }}>
          <h2>شروع {config.titleFa}</h2>
          {config.setup}
          <p className="muted">بعد از هر پاسخ، توضیح آموزشی می‌بینی و نتیجه در تاریخچه همین آزمون ذخیره می‌شود.</p>
          {loadError && <p role="alert">{loadError}</p>}
          <button className="btn primary" disabled={loading || config.startDisabled} onClick={() => void start()}>
            {loading ? "در حال بارگذاری سؤال‌ها…" : "شروع آزمون"}
          </button>
        </section>
        <section className="card">
          <h3>تاریخچه {config.titleFa}</h3>
          {history === null ? <LoadingState /> : history.length === 0 ? (
            <p className="muted">هنوز تلاشی برای این آزمون ثبت نشده است.</p>
          ) : (
            <ul className="tight">
              {history.map((attempt) => (
                <li key={attempt.id ?? attempt.createdAt}>
                  {new Date(attempt.createdAt).toLocaleString("fa-IR")} — {attempt.score} از {attempt.total} درست
                  {attempt.durationMs ? ` · ${Math.round(attempt.durationMs / 1000)} ثانیه` : ""}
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
        <div className="page-head"><h1>نتیجه {config.titleFa}</h1></div>
        <section className={`card ${config.accent}`} style={{ marginBottom: 14 }}>
          <h2>{result.score} از {result.total} درست</h2>
          <ProgressBar value={result.total ? (result.score / result.total) * 100 : 0} label="نمره آزمون" />
          {saveError && <p role="alert">{saveError}</p>}
        </section>
        {wrong.length > 0 ? (
          <section className="card">
            <h3>اشتباه‌ها برای مرور</h3>
            <ul className="tight">
              {wrong.map((q) => (
                <li key={q.id}>
                  <span className="en">{q.sourceRef}</span>
                  <span className="muted"> — {q.explanationFa}</span>
                </li>
              ))}
            </ul>
            <Link className="btn" to="/review">رفتن به مرور</Link>
          </section>
        ) : (
          <section className="card mint"><h3>همه پاسخ‌ها درست بود.</h3></section>
        )}
        <div className="row" style={{ justifyContent: "flex-start", marginTop: 14 }}>
          <button className="btn primary" onClick={() => void start()}>تلاش دوباره</button>
          <button className="btn" onClick={() => setPhase("start")}>تاریخچه آزمون</button>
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
        <h1>{config.titleFa}</h1>
        <span className="badge">{index + 1} از {questions.length} · {question.level === "IELTS" ? "واژگان IELTS" : question.level}</span>
      </div>
      <ProgressBar value={(index / questions.length) * 100} label="پیشرفت آزمون" />
      <section className="card" style={{ marginTop: 14 }}>
        <h2 className={question.promptDir === "ltr" ? "en" : undefined} dir={question.promptDir}>
          {config.promptLabel(question)}
        </h2>
        {question.typed ? (
          <div style={{ marginTop: 14 }}>
            <p className="muted">جمله درست را کامل تایپ کن:</p>
            <input
              className="search en" dir="ltr" lang="en" type="text" value={typedText}
              disabled={answered} aria-label="پاسخ تایپی"
              placeholder="Type the corrected sentence…"
              onChange={(e) => setTypedText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && typedText.trim() && !answered) setCurrent(typedText); }}
            />
            {!answered && (
              <button className="btn" disabled={!typedText.trim()} onClick={() => setCurrent(typedText)}>
                بررسی پاسخ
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
                <button key={`${option}-${i}`} className={cls} disabled={answered}
                  onClick={() => setCurrent(i)} aria-pressed={current === i}>
                  {option}
                </button>
              );
            })}
          </div>
        )}
        {answered && (
          <div className="feedback" role="status">
            <strong>{correct ? "درست است." : "درست نیست."}</strong>
            {!correct && question.typed && (
              <p className="en" style={{ margin: "4px 0 0" }}>{question.answerText}</p>
            )}
            <p style={{ margin: "4px 0 0" }}>{question.explanationFa}</p>
          </div>
        )}
        <button className="btn primary" disabled={!answered} onClick={() => void next()}>
          {index + 1 < questions.length ? "سؤال بعدی" : "دیدن نتیجه"}
        </button>
      </section>
    </>
  );
}
