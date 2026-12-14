import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SpeakButton } from "../../core/SpeakButton";
import { repo } from "../../core/repositories";
import { LEVELS, levelLabel, type Level, type VocabStatus } from "../../core/types";
import { CONTENT_ERROR_FA, loadVocabulary, useAsync } from "../../data/bank";
import { EmptyState, Icon, LoadingState, pastelAt } from "../../design-system/components";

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
    for (const w of bank.data) if (!seen.has(w.unit)) seen.set(w.unit, w.unitTitleFa || w.unitTitleEn);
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
        <h1>کارت‌های واژگان</h1>
        <span className="badge en">Vocabulary Cards{bank.status === "ready" ? ` · ${bank.data.length}` : ""}</span>
      </div>
      <p className="lead">سطح را انتخاب کن؛ جست‌وجو داخل همان سطح انجام می‌شود. تلفظ واژه و مثال جدا پخش می‌شود.</p>
      <div className="chip-row" role="group" aria-label="انتخاب سطح">
        {LEVELS.map((l) => (
          <button key={l} className="chip" aria-pressed={level === l} onClick={() => setLevel(l)}>
            {levelLabel(l)}
          </button>
        ))}
      </div>
      <input className="search" type="search" placeholder="جست‌وجو: word یا معنی فارسی…" value={query}
        onChange={(e) => setQuery(e.target.value)} aria-label="جست‌وجوی واژه" />
      {units.length > 0 && (
        <div className="chip-row" role="group" aria-label="فیلتر یونیت">
          <button className="chip" aria-pressed={unit === "all"} onClick={() => setUnit("all")}>همه یونیت‌ها</button>
          {units.map(([n, title]) => (
            <button key={n} className="chip" aria-pressed={unit === n} onClick={() => setUnit(n)}>
              یونیت {n} · {title}
            </button>
          ))}
        </div>
      )}

      {bank.status === "loading" || states === null ? <LoadingState /> :
       bank.status === "error" ? <div className="card empty" role="alert">{CONTENT_ERROR_FA}</div> :
       filtered.length === 0 ? (
        <EmptyState>واژه‌ای با این جست‌وجو و فیلتر پیدا نشد.</EmptyState>
      ) : (
        <>
          <p className="muted">{filtered.length} واژه · نمایش {Math.min(visible, filtered.length)} مورد اول</p>
          <div className="grid">
            {filtered.slice(0, visible).map((word, i) => {
              const status = states.get(word.id);
              return (
                <article key={word.id} className={`card ${pastelAt(i)}`}>
                  <div className="row">
                    <div>
                      <div className="word-title en">{word.word}</div>
                      <p className="muted">{word.meaningFa} · یونیت {word.unit}</p>
                    </div>
                    <span className="badge">{levelLabel(word.level)}</span>
                  </div>
                  <div className="row" style={{ justifyContent: "flex-start" }}>
                    <Link className="btn" to={`/vocabulary/cards/${word.id}?level=${word.level}`}>باز کردن کارت</Link>
                    <SpeakButton text={word.word} label={`Play pronunciation of ${word.word}`}>تلفظ واژه</SpeakButton>
                    <button className="btn" aria-pressed={status === "saved"} onClick={() => void toggle(word.id, "saved")}>
                      <Icon name="bookmark" /> {status === "saved" ? "ذخیره‌شده" : "ذخیره برای مرور"}
                    </button>
                    <button className="btn" aria-pressed={status === "learned"} onClick={() => void toggle(word.id, "learned")}>
                      <Icon name="check" /> {status === "learned" ? "یاد گرفته‌ام" : "یاد گرفتم"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {visible < filtered.length && (
            <p style={{ textAlign: "center", marginTop: 16 }}>
              <button className="btn primary" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                نمایش بیشتر ({filtered.length - visible} واژه دیگر)
              </button>
            </p>
          )}
        </>
      )}
    </>
  );
}
