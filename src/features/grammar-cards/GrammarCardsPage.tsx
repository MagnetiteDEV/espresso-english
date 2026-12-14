import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import type { Level } from "../../core/types";
import { CONTENT_ERROR_FA, loadGrammarCards, useAsync } from "../../data/bank";
import { EmptyState, Icon, LoadingState, pastelAt } from "../../design-system/components";

const GRAMMAR_LEVELS: Level[] = ["A2", "B1", "B2", "C1"];

export default function GrammarCardsPage() {
  const [level, setLevel] = useState<Level | "all">("all");
  const [category, setCategory] = useState("all");
  const [read, setRead] = useState<Set<string> | null>(null);
  const bank = useAsync(loadGrammarCards, []);

  useEffect(() => {
    repo.grammarStates()
      .then((rows) => setRead(new Set(rows.filter((r) => r.read).map((r) => r.id))))
      .catch(() => setRead(new Set()));
  }, []);

  const categories = useMemo(() => {
    if (bank.status !== "ready") return [];
    const seen = new Map<string, string>();
    for (const c of bank.data) if (!seen.has(c.category)) seen.set(c.category, c.categoryFa);
    return [...seen.entries()];
  }, [bank]);

  const filtered = bank.status === "ready"
    ? bank.data.filter((c) =>
        (level === "all" || c.level === level) &&
        (category === "all" || c.category === category))
    : [];

  async function toggleRead(id: string) {
    if (!read) return;
    const next = !read.has(id);
    await repo.setGrammarRead(id, next);
    setRead((prev) => {
      const set = new Set(prev);
      if (next) set.add(id); else set.delete(id);
      return set;
    });
  }

  return (
    <>
      <div className="page-head">
        <h1>کارت‌های گرامر</h1>
        <span className="badge en">Grammar Cards{bank.status === "ready" ? ` · ${bank.data.length}` : ""}</span>
      </div>
      <p className="lead">هر کارت: توضیح فارسی، فرمول، سه مثال با ترجمه و خطای رایج با تصحیح آن.</p>
      <div className="chip-row" role="group" aria-label="فیلتر سطح">
        <button className="chip" aria-pressed={level === "all"} onClick={() => setLevel("all")}>همه سطح‌ها</button>
        {GRAMMAR_LEVELS.map((l) => (
          <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>
        ))}
      </div>
      <div className="chip-row" role="group" aria-label="فیلتر دسته">
        <button className="chip" aria-pressed={category === "all"} onClick={() => setCategory("all")}>همه دسته‌ها</button>
        {categories.map(([en, fa]) => (
          <button key={en} className="chip" aria-pressed={category === en} onClick={() => setCategory(en)}>
            {fa}
          </button>
        ))}
      </div>
      {bank.status === "loading" || read === null ? <LoadingState /> :
       bank.status === "error" ? <div className="card empty" role="alert">{CONTENT_ERROR_FA}</div> :
       filtered.length === 0 ? (
        <EmptyState>کارتی با این فیلتر نیست.</EmptyState>
      ) : (
        <div className="grid">
          {filtered.map((card, i) => {
            const isRead = read.has(card.id);
            return (
              <article key={card.id} className={`card ${pastelAt(i)}`}>
                <div className="row">
                  <h3 className="en">{card.title}</h3>
                  <span className="badge">{card.level} · Band {card.band}{isRead ? " · خوانده‌شده" : ""}</span>
                </div>
                <p>{card.titleFa} · {card.categoryFa}</p>
                <p className="en"><strong>{card.formula}</strong></p>
                <div className="row" style={{ justifyContent: "flex-start" }}>
                  <Link className="btn" to={`/grammar/cards/${card.id}`}>باز کردن کارت</Link>
                  <button className="btn" aria-pressed={isRead} onClick={() => void toggleRead(card.id)}>
                    <Icon name="check" /> {isRead ? "خواندم، بلدم" : "علامت خوانده‌شده"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
