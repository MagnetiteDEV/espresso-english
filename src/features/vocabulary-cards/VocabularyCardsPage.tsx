import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SpeakButton } from "../../core/SpeakButton";
import { repo } from "../../core/repositories";
import { LEVELS, levelLabel, type Level, type VocabStatus } from "../../core/types";
import { CONTENT_ERROR, loadVocabulary, useAsync } from "../../data/bank";
import { EmptyState, formatNumber, Icon, LoadingState, pastelAt, TranslationFa } from "../../design-system/components";

const PAGE_SIZE = 60;
const normalize = (s: string) =>
  s.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/‌/g, " ").trim();

export default function VocabularyCardsPage() {
  const [level, setLevel] = useState<Level>("A1");
  const [unit, setUnit] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [states, setStates] = useState<Map<string, VocabStatus> | null>(null);
  const bank = useAsync(() => loadVocabulary(level), [level]);

  useEffect(() => {
    repo.vocabStates()
      .then((rows) => setStates(new Map(rows.map((r) => [r.id, r.status]))))
      .catch(() => setStates(new Map()));
  }, []);

  useEffect(() => { setUnit("all"); setVisible(PAGE_SIZE); }, [level]);
  useEffect(() => { setVisible(PAGE_SIZE); }, [unit, query]);

  const units = useMemo(() => {
    if (bank.status !== "ready") return [];
    const seen = new Map<number, string>();
    for (const w of bank.data) if (!seen.has(w.unit)) seen.set(w.unit, w.unitTitleEn || w.unitTitleFa);
    return [...seen.entries()].sort((a, b) => a[0] - b[0]);
  }, [bank]);

  const filtered = useMemo(() => {
    if (bank.status !== "ready") return [];
    const q = normalize(query);
    return bank.data.filter((w) => {
      if (unit !== "all" && w.unit !== unit) return false;
      return !q || normalize(w.word).includes(q) || normalize(w.meaningFa).includes(q);
    });
  }, [bank, unit, query]);

  async function toggle(id: string, status: VocabStatus) {
    if (!states) return;
    const next = states.get(id) === status ? null : status;
    await repo.setVocabStatus(id, next);
    setStates((prev) => {
      const map = new Map(prev);
      if (next) map.set(id, next); else map.delete(id);
      return map;
    });
  }

  return (
    <>
      <div className="page-head">
        <h1>Vocabulary Cards</h1>
        <span className="badge">{bank.status === "ready" ? `${formatNumber(bank.data.length)} words` : "Vocabulary"}</span>
      </div>
      <p className="lead">Choose a level; search runs within that level. Word and example pronunciation play separately.</p>
      <div className="chip-row" role="group" aria-label="Choose level">
        {LEVELS.map((l) => (
          <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
            {levelLabel(l)}
          </button>
        ))}
      </div>
      <input className="search" type="search" placeholder="Search: word or Persian meaning…" value={query}
        onChange={(e) => setQuery(e.target.value)} aria-label="Search words" />
      {units.length > 0 && (
        <div className="chip-row" role="group" aria-label="Filter by unit">
          <button className="chip" aria-pressed={unit === "all"} onClick={() => setUnit("all")}>All Units</button>
          {units.map(([n, title]) => (
            <button key={n} className="chip" aria-pressed={unit === n} onClick={() => setUnit(n)}>
              Unit {n} · {title}
            </button>
          ))}
        </div>
      )}

      {bank.status === "loading" || states === null ? <LoadingState /> :
       bank.status === "error" ? <div className="card empty" role="alert">{CONTENT_ERROR}</div> :
       filtered.length === 0 ? (
        <EmptyState>No words match this search and filter.</EmptyState>
      ) : (
        <>
          <p className="muted">{formatNumber(filtered.length)} words · Showing the first {formatNumber(Math.min(visible, filtered.length))}</p>
          <div className="grid">
            {filtered.slice(0, visible).map((word, i) => {
              const status = states.get(word.id);
              return (
                <article key={word.id} className={`card ${pastelAt(i)} feature-card`}>
                  <div className="row">
                    <div>
                      <div className="word-title">{word.word}</div>
                      <p className="muted">Unit {word.unit}</p>
                    </div>
                    <span className="badge">{levelLabel(word.level)}</span>
                  </div>
                  <TranslationFa className="muted">{word.meaningFa}</TranslationFa>
                  <div className="card-actions card-actions-4">
                    <Link className="btn" to={`/vocabulary/cards/${word.id}?level=${word.level}`}>Open Card</Link>
                    <SpeakButton text={word.word} label={`Play pronunciation of ${word.word}`}>Pronounce</SpeakButton>
                    <button className="btn" aria-pressed={status === "saved"} onClick={() => void toggle(word.id, "saved")}>
                      <Icon name="bookmark" /> {status === "saved" ? "Saved" : "Save for Review"}
                    </button>
                    <button className="btn" aria-pressed={status === "learned"} onClick={() => void toggle(word.id, "learned")}>
                      <Icon name="check" /> {status === "learned" ? "Learned" : "Mark as Learned"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {visible < filtered.length && (
            <p style={{ textAlign: "center", marginTop: 16 }}>
              <button className="btn primary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Show More ({formatNumber(filtered.length - visible)} more words)
              </button>
            </p>
          )}
        </>
      )}
    </>
  );
}
