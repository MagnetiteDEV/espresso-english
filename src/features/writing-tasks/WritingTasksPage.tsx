import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { countWords, repo } from "../../core/repositories";
import { useSessionState } from "../../core/useSessionState";
import type { WritingDraft } from "../../core/types";
import { CONTENT_ERROR, loadWriting, useAsync } from "../../data/bank";
import { EmptyState, formatNumber, LoadingState, pastelAt, TranslationFa } from "../../design-system/components";

const TASKS = ["Task 1 Academic", "Task 1 General", "Task 2"];
const PAGE_SIZE = 30;

export default function WritingTasksPage() {
  const [task, setTaskRaw] = useSessionState("w.task", "all");
  const [type, setType] = useSessionState("w.type", "all");
  const setTask = (t: string) => { setTaskRaw(t); setType("all"); };
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [drafts, setDrafts] = useState<Map<string, WritingDraft> | null>(null);
  const bank = useAsync(loadWriting, []);

  useEffect(() => {
    repo.drafts()
      .then((rows) => setDrafts(new Map(rows.map((d) => [d.taskId, d]))))
      .catch(() => setDrafts(new Map()));
  }, []);

  useEffect(() => { setVisible(PAGE_SIZE); }, [task, type]);

  const types = useMemo(() => {
    if (bank.status !== "ready") return [];
    return bank.data.types.filter((t) => task === "all" || t.task === task);
  }, [bank, task]);

  const filtered = bank.status === "ready"
    ? bank.data.prompts.filter((p) =>
        (task === "all" || p.task === task) && (type === "all" || p.type === type))
    : [];

  return (
    <>
      <div className="page-head">
        <h1>Writing Tasks</h1>
        <span className="badge">{bank.status === "ready" ? `${formatNumber(bank.data.prompts.length)} tasks` : "Writing"}</span>
      </div>
      <p className="lead">Drafts auto-save on this device and remain after you close the app.</p>
      <div className="chip-row" role="group" aria-label="Filter by task">
        <button className="chip" aria-pressed={task === "all"} onClick={() => setTask("all")}>All Tasks</button>
        {TASKS.map((t) => (
          <button key={t} className="chip" aria-pressed={task === t} onClick={() => setTask(t)}>{t}</button>
        ))}
      </div>
      <div className="chip-row" role="group" aria-label="Filter by type">
        <button className="chip" aria-pressed={type === "all"} onClick={() => setType("all")}>All Types</button>
        {types.map((t) => (
          <button key={`${t.task}-${t.type}`} className="chip" aria-pressed={type === t.type}
            onClick={() => setType(t.type)}>
            {t.type}
          </button>
        ))}
      </div>

      {bank.status === "loading" || drafts === null ? <LoadingState /> :
       bank.status === "error" ? <div className="card empty" role="alert">{CONTENT_ERROR}</div> :
       filtered.length === 0 ? <EmptyState>No tasks match this filter.</EmptyState> : (
        <>
          <p className="muted">{formatNumber(filtered.length)} tasks · Showing the first {formatNumber(Math.min(visible, filtered.length))}</p>
          <div className="grid">
            {filtered.slice(0, visible).map((prompt, i) => {
              const draft = drafts.get(prompt.id);
              const statusLabel = !draft?.text.trim()
                ? "New"
                : draft.status === "completed"
                  ? "Completed"
                  : `Draft · ${formatNumber(countWords(draft.text))} words`;
              return (
                <article key={prompt.id} className={`card ${pastelAt(i)} feature-card`}>
                  <div className="row">
                    <h3>{prompt.task} · {prompt.type}</h3>
                    <span className="badge">{formatNumber(prompt.minWords)}+ words · {formatNumber(prompt.timeMinutes)} minutes</span>
                  </div>
                  {prompt.topic && <p className="muted">{prompt.topic}</p>}
                  <p>{prompt.promptEn}</p>
                  <p className="muted">Status: {statusLabel}</p>
                  <div className="card-actions">
                    <Link className="btn" to={`/writing/tasks/${prompt.id}`}>
                      {draft?.text.trim() ? "Continue Writing" : "Start Writing"}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {visible < filtered.length && (
            <p style={{ textAlign: "center", marginTop: 16 }}>
              <button className="btn primary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Show More ({formatNumber(filtered.length - visible)} more tasks)
              </button>
            </p>
          )}

          <details className="card" style={{ marginTop: 18 }}>
            <summary><strong>Key Writing Phrases</strong> ({formatNumber(bank.data.phrases.length)} phrases)</summary>
            <ul className="tight">
              {bank.data.phrases.map((p) => (
                <li key={`${p.function}-${p.phrase}`}>
                  <span>{p.phrase}</span>
                  <TranslationFa className="muted">{p.meaningFa} ({p.functionFa})</TranslationFa>
                </li>
              ))}
            </ul>
          </details>
          <details className="card" style={{ marginTop: 14 }}>
            <summary><strong>Band Descriptors</strong></summary>
            {bank.data.bandDescriptors.map((b) => (
              <div key={b.band} style={{ marginTop: 12 }}>
                <h3>Band {b.band}</h3>
                <p><strong>Task Achievement:</strong> {b.taskAchievement}</p>
                <p><strong>Coherence &amp; Cohesion:</strong> {b.coherenceCohesion}</p>
                <p><strong>Lexical Resource:</strong> {b.lexicalResource}</p>
                <p><strong>Grammar:</strong> {b.grammar}</p>
              </div>
            ))}
          </details>
        </>
      )}
    </>
  );
}
