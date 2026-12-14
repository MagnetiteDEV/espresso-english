import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { countWords, repo } from "../../core/repositories";
import type { DraftStatus } from "../../core/types";
import { CONTENT_ERROR, loadWriting, useAsync } from "../../data/bank";
import { EmptyState, formatNumber, LoadingState, TranslationFa } from "../../design-system/components";

export default function WritingTaskDetailPage() {
  const { taskId } = useParams();
  const bank = useAsync(loadWriting, []);
  const task = bank.status === "ready"
    ? bank.data.prompts.find((t) => t.id === taskId)
    : undefined;
  const typeInfo = bank.status === "ready" && task
    ? bank.data.types.find((t) => t.task === task.task && t.type === task.type)
    : undefined;
  const [text, setText] = useState<string | null>(null);
  const [status, setStatus] = useState<DraftStatus>("draft");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const latest = useRef({ taskId: "", text: "", status: "draft" as DraftStatus });
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!task) return;
    let cancelled = false;
    repo.getDraft(task.id)
      .then((draft) => {
        if (cancelled) return;
        setText(draft?.text ?? "");
        setStatus(draft?.status ?? "draft");
        setSavedAt(draft?.updatedAt ?? null);
        latest.current = { taskId: task.id, text: draft?.text ?? "", status: draft?.status ?? "draft" };
      })
      .catch(() => { if (!cancelled) setText(""); });
    return () => { cancelled = true; };
  }, [task]);

  async function persist() {
    const { taskId: id, text: currentText, status: currentStatus } = latest.current;
    if (!id) return;
    try {
      const draft = await repo.saveDraft(id, currentText, currentStatus);
      setSavedAt(draft.updatedAt);
      setSaveError(null);
    } catch {
      setSaveError("Auto-save failed. Your text is still on this page; keep typing to retry.");
    }
  }

  // Save on unmount (route change) and when the tab/app is hidden.
  useEffect(() => {
    const onVisibility = () => { if (document.visibilityState === "hidden") void persist(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(timer.current);
      void persist();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scheduleSave() {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(), 600);
  }

  if (bank.status === "loading") return <LoadingState />;
  if (bank.status === "error") return <div className="card empty" role="alert">{CONTENT_ERROR}</div>;
  if (!task) {
    return (
      <>
        <EmptyState>This writing task was not found.</EmptyState>
        <p><Link className="btn" to="/writing/tasks">Back to Writing Tasks</Link></p>
      </>
    );
  }
  if (text === null) return <LoadingState />;

  const words = countWords(text);
  return (
    <>
      <div className="page-head">
        <h1>{task.task}</h1>
        <span className="badge">{formatNumber(task.minWords)}+ words · {formatNumber(task.timeMinutes)} minutes</span>
      </div>
      <p className="lead">
        {task.type}
        {task.topic ? <> · {task.topic}</> : null}
      </p>
      {typeInfo && <TranslationFa className="lead">{typeInfo.typeFa}</TranslationFa>}
      <section className="card pink" style={{ marginBottom: 14 }}>
        <p>{task.promptEn}</p>
        {task.dataOrBullets && (
          <>
            <hr className="divider" />
            <p className="muted">Task data / notes:</p>
            <p>{task.dataOrBullets}</p>
          </>
        )}
      </section>

      {typeInfo && (
        <details className="card" style={{ marginBottom: 14 }}>
          <summary><strong>Structure &amp; Key Phrases</strong></summary>
          <TranslationFa>{typeInfo.descriptionFa}</TranslationFa>
          <p className="muted">Suggested structure:</p>
          <ol className="tight">
            {typeInfo.structure.map((line) => <li key={line}>{line}</li>)}
          </ol>
          <p className="muted">Key phrases:</p>
          <ul className="tight">
            {typeInfo.keyPhrases.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </details>
      )}

      <label htmlFor="writing-editor" className="muted">Your answer in English</label>
      <textarea
        id="writing-editor" className="editor" dir="ltr" lang="en" value={text}
        placeholder="Write here…"
        onChange={(e) => {
          setText(e.target.value);
          latest.current = { taskId: task.id, text: e.target.value, status };
          scheduleSave();
        }}
      />
      <div className="row" style={{ marginTop: 10 }}>
        <span className="muted">
          {formatNumber(words)} words · Minimum {formatNumber(task.minWords)} words
          {savedAt ? ` · Last saved ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(savedAt))}` : ""}
        </span>
        <span className="muted">{status === "completed" ? "Status: Completed" : "Status: Draft"}</span>
      </div>
      {saveError && <p role="alert">{saveError}</p>}
      <div className="card-actions" style={{ marginTop: 12 }}>
        <button className="btn primary" onClick={() => {
          const next: DraftStatus = status === "completed" ? "draft" : "completed";
          setStatus(next);
          latest.current = { taskId: task.id, text, status: next };
          void persist();
        }}>
          {status === "completed" ? "Move Back to Draft" : "Mark as Completed"}
        </button>
        <Link className="btn" to="/writing/tasks">Back to Tasks</Link>
      </div>
    </>
  );
}
