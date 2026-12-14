import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { countWords, repo } from "../../core/repositories";
import type { DraftStatus } from "../../core/types";
import { CONTENT_ERROR_FA, loadWriting, useAsync } from "../../data/bank";
import { EmptyState, LoadingState } from "../../design-system/components";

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
      setSaveError("ذخیره خودکار ناموفق بود؛ متن روی صفحه هست، دوباره تایپ کن تا تلاش بعدی انجام شود.");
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
  if (bank.status === "error") return <div className="card empty" role="alert">{CONTENT_ERROR_FA}</div>;
  if (!task) {
    return (
      <>
        <EmptyState>این تسک نوشتاری پیدا نشد.</EmptyState>
        <p><Link className="btn" to="/writing/tasks">بازگشت به تسک‌های نوشتاری</Link></p>
      </>
    );
  }
  if (text === null) return <LoadingState />;

  const words = countWords(text);
  return (
    <>
      <div className="page-head">
        <h1 className="en">{task.task}</h1>
        <span className="badge">{task.minWords}+ کلمه · {task.timeMinutes} دقیقه</span>
      </div>
      <p className="lead">
        {typeInfo ? `${typeInfo.typeFa} · ` : ""}<span className="en">{task.type}</span>
        {task.topic ? <> · <span className="en">{task.topic}</span></> : null}
      </p>
      <section className="card pink" style={{ marginBottom: 14 }}>
        <p className="en">{task.promptEn}</p>
        {task.dataOrBullets && (
          <>
            <hr className="divider" />
            <p className="muted">داده‌ها / نکات تسک:</p>
            <p className="en">{task.dataOrBullets}</p>
          </>
        )}
      </section>

      {typeInfo && (
        <details className="card" style={{ marginBottom: 14 }}>
          <summary><strong>ساختار و عبارت‌های کلیدی {typeInfo.typeFa}</strong></summary>
          <p style={{ marginTop: 10 }}>{typeInfo.descriptionFa}</p>
          <p className="muted">ساختار پیشنهادی:</p>
          <ol className="tight en">
            {typeInfo.structure.map((line) => <li key={line}>{line}</li>)}
          </ol>
          <p className="muted">عبارت‌های کلیدی:</p>
          <ul className="tight">
            {typeInfo.keyPhrases.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </details>
      )}

      <label htmlFor="writing-editor" className="muted">پاسخ تو به انگلیسی</label>
      <textarea
        id="writing-editor" className="editor en" dir="ltr" lang="en" value={text}
        placeholder="Write here…"
        onChange={(e) => {
          setText(e.target.value);
          latest.current = { taskId: task.id, text: e.target.value, status };
          scheduleSave();
        }}
      />
      <div className="row" style={{ marginTop: 10 }}>
        <span className="muted">
          {words} کلمه · حداقل {task.minWords} کلمه
          {savedAt ? ` · آخرین ذخیره ${new Date(savedAt).toLocaleTimeString("fa-IR")}` : ""}
        </span>
        <span className="muted">{status === "completed" ? "وضعیت: تکمیل‌شده" : "وضعیت: پیش‌نویس"}</span>
      </div>
      {saveError && <p role="alert">{saveError}</p>}
      <div className="row" style={{ justifyContent: "flex-start", marginTop: 12 }}>
        <button className="btn primary" onClick={() => {
          const next: DraftStatus = status === "completed" ? "draft" : "completed";
          setStatus(next);
          latest.current = { taskId: task.id, text, status: next };
          void persist();
        }}>
          {status === "completed" ? "برگرداندن به پیش‌نویس" : "علامت تکمیل‌شده"}
        </button>
        <Link className="btn" to="/writing/tasks">بازگشت به تسک‌ها</Link>
      </div>
    </>
  );
}
