import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { countWords, repo } from "../../core/repositories";
import type { WritingDraft } from "../../core/types";
import { CONTENT_ERROR_FA, loadWriting, useAsync } from "../../data/bank";
import { EmptyState, LoadingState, pastelAt } from "../../design-system/components";

const TASKS = ["Task 1 Academic", "Task 1 General", "Task 2"];
const PAGE_SIZE = 30;

export default function WritingTasksPage() {
  const [task, setTask] = useState<string>("all");
  const [type, setType] = useState<string>("all");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [drafts, setDrafts] = useState<Map<string, WritingDraft> | null>(null);
  const bank = useAsync(loadWriting, []);

  useEffect(() => {
    repo.drafts()
      .then((rows) => setDrafts(new Map(rows.map((d) => [d.taskId, d]))))
      .catch(() => setDrafts(new Map()));
  }, []);

  useEffect(() => { setType("all"); setVisible(PAGE_SIZE); }, [task]);
  useEffect(() => { setVisible(PAGE_SIZE); }, [type]);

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
        <h1>تسک‌های نوشتاری</h1>
        <span className="badge en">Writing Tasks{bank.status === "ready" ? ` · ${bank.data.prompts.length}` : ""}</span>
      </div>
      <p className="lead">پیش‌نویس به‌صورت خودکار روی همین دستگاه ذخیره می‌شود و بعد از بستن اپ هم می‌ماند.</p>
      <div className="chip-row" role="group" aria-label="فیلتر تسک">
        <button className="chip" aria-pressed={task === "all"} onClick={() => setTask("all")}>همه</button>
        {TASKS.map((t) => (
          <button key={t} className="chip en" aria-pressed={task === t} onClick={() => setTask(t)}>{t}</button>
        ))}
      </div>
      <div className="chip-row" role="group" aria-label="فیلتر نوع">
        <button className="chip" aria-pressed={type === "all"} onClick={() => setType("all")}>همه نوع‌ها</button>
        {types.map((t) => (
          <button key={`${t.task}-${t.type}`} className="chip" aria-pressed={type === t.type}
            onClick={() => setType(t.type)}>
            {t.typeFa}
          </button>
        ))}
      </div>

      {bank.status === "loading" || drafts === null ? <LoadingState /> :
       bank.status === "error" ? <div className="card empty" role="alert">{CONTENT_ERROR_FA}</div> :
       filtered.length === 0 ? <EmptyState>تسکی با این فیلتر نیست.</EmptyState> : (
        <>
          <p className="muted">{filtered.length} تسک · نمایش {Math.min(visible, filtered.length)} مورد اول</p>
          <div className="grid">
            {filtered.slice(0, visible).map((prompt, i) => {
              const draft = drafts.get(prompt.id);
              const statusFa = !draft?.text.trim()
                ? "جدید (New)"
                : draft.status === "completed"
                  ? "تکمیل‌شده (Completed)"
                  : `پیش‌نویس (Draft) · ${countWords(draft.text)} کلمه`;
              return (
                <article key={prompt.id} className={`card ${pastelAt(i)}`}>
                  <div className="row">
                    <h3 className="en">{prompt.task} · {prompt.type}</h3>
                    <span className="badge">{prompt.minWords}+ کلمه · {prompt.timeMinutes} دقیقه</span>
                  </div>
                  {prompt.topic && <p className="muted en">{prompt.topic}</p>}
                  <p className="en">{prompt.promptEn}</p>
                  <p className="muted">وضعیت: {statusFa}</p>
                  <Link className="btn" to={`/writing/tasks/${prompt.id}`}>
                    {draft?.text.trim() ? "ادامه نوشتن" : "شروع نوشتن"}
                  </Link>
                </article>
              );
            })}
          </div>
          {visible < filtered.length && (
            <p style={{ textAlign: "center", marginTop: 16 }}>
              <button className="btn primary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                نمایش بیشتر ({filtered.length - visible} تسک دیگر)
              </button>
            </p>
          )}

          <details className="card" style={{ marginTop: 18 }}>
            <summary><strong>عبارت‌های کلیدی Writing</strong> ({bank.data.phrases.length} عبارت)</summary>
            <ul className="tight">
              {bank.data.phrases.map((p) => (
                <li key={`${p.function}-${p.phrase}`}>
                  <span className="en">{p.phrase}</span>
                  <span className="muted"> — {p.meaningFa} ({p.functionFa})</span>
                </li>
              ))}
            </ul>
          </details>
          <details className="card" style={{ marginTop: 14 }}>
            <summary><strong>معیارهای نمره‌دهی (Band Descriptors)</strong></summary>
            {bank.data.bandDescriptors.map((b) => (
              <div key={b.band} style={{ marginTop: 12 }}>
                <h3 className="en">Band {b.band}</h3>
                <p className="en"><strong>Task Achievement:</strong> {b.taskAchievement}</p>
                <p className="en"><strong>Coherence &amp; Cohesion:</strong> {b.coherenceCohesion}</p>
                <p className="en"><strong>Lexical Resource:</strong> {b.lexicalResource}</p>
                <p className="en"><strong>Grammar:</strong> {b.grammar}</p>
              </div>
            ))}
          </details>
        </>
      )}
    </>
  );
}
