import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import { useSessionState } from "../../core/useSessionState";
import type { Level } from "../../core/types";
import { CONTENT_ERROR, loadGrammarCards, useAsync } from "../../data/bank";
import { EmptyState, formatNumber, Icon, LoadingState, pastelAt, TranslationFa } from "../../design-system/components";

const GRAMMAR_LEVELS: Level[] = ["A2", "B1", "B2", "C1"];

export default function GrammarCardsPage() {
  const [level, setLevel] = useSessionState<Level | "all">("g.level", "all");
  const [category, setCategory] = useSessionState("g.cat", "all");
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
        <h1>Grammar Cards</h1>
        <span className="badge">{bank.status === "ready" ? `${formatNumber(bank.data.length)} cards` : "Grammar"}</span>
      </div>
      <p className="lead">Each card has a Persian explanation, the formula, three translated examples, and a common error with its correction.</p>
      <div className="chip-row" role="group" aria-label="Filter by level">
        <button className="chip" aria-pressed={level === "all"} onClick={() => setLevel("all")}>All Levels</button>
        {GRAMMAR_LEVELS.map((l) => (
          <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>
        ))}
      </div>
      <div className="chip-row" role="group" aria-label="Filter by category">
        <button className="chip" aria-pressed={category === "all"} onClick={() => setCategory("all")}>All Categories</button>
        {categories.map(([en]) => (
          <button key={en} className="chip" aria-pressed={category === en} onClick={() => setCategory(en)}>
            {en}
          </button>
        ))}
      </div>
      {bank.status === "loading" || read === null ? <LoadingState /> :
       bank.status === "error" ? <div className="card empty" role="alert">{CONTENT_ERROR}</div> :
       filtered.length === 0 ? (
        <EmptyState>No cards match this filter.</EmptyState>
      ) : (
        <div className="grid">
          {filtered.map((card, i) => {
            const isRead = read.has(card.id);
            return (
              <article key={card.id} className={`card ${pastelAt(i)} feature-card`}>
                <div className="row">
                  <h3>{card.title}</h3>
                  <span className="badge">{card.level} · Band {card.band}{isRead ? " · Read" : ""}</span>
                </div>
                <TranslationFa>{card.titleFa} · {card.categoryFa}</TranslationFa>
                <p><strong>{card.formula}</strong></p>
                <div className="card-actions">
                  <Link className="btn" to={`/grammar/cards/${card.id}`}>Open Card</Link>
                  <button className="btn" aria-pressed={isRead} onClick={() => void toggleRead(card.id)}>
                    <Icon name="check" /> {isRead ? "Read" : "Mark as Read"}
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
