import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { SpeakButton } from "../../core/SpeakButton";
import { repo } from "../../core/repositories";
import { LEVELS, levelLabel, type Level, type VocabStatus, type VocabularyEntry } from "../../core/types";
import { CONTENT_ERROR_FA, loadVocabulary, useAsync } from "../../data/bank";
import { EmptyState, Icon, LoadingState } from "../../design-system/components";

async function findWord(id: string, levelHint: string | null): Promise<VocabularyEntry | null> {
  const order: Level[] = LEVELS.includes(levelHint as Level)
    ? [levelHint as Level, ...LEVELS.filter((l) => l !== levelHint)]
    : LEVELS;
  for (const level of order) {
    const words = await loadVocabulary(level);
    const hit = words.find((w) => w.id === id);
    if (hit) return hit;
    if (levelHint) return null; // hint given: only that level file is authoritative
  }
  return null;
}

export default function VocabularyCardDetailPage() {
  const { cardId } = useParams();
  const [params] = useSearchParams();
  const bank = useAsync(() => findWord(cardId ?? "", params.get("level")), [cardId]);
  const [status, setStatus] = useState<VocabStatus | null | undefined>(undefined);
  const word = bank.status === "ready" ? bank.data : null;

  useEffect(() => {
    if (!word) return;
    repo.vocabStates()
      .then((rows) => setStatus(rows.find((r) => r.id === word.id)?.status ?? null))
      .catch(() => setStatus(null));
  }, [word]);

  if (bank.status === "loading") return <LoadingState />;
  if (bank.status === "error") return <div className="card empty" role="alert">{CONTENT_ERROR_FA}</div>;
  if (!word) {
    return (
      <>
        <EmptyState>این کارت واژگان پیدا نشد.</EmptyState>
        <p><Link className="btn" to="/vocabulary/cards">بازگشت به کارت‌های واژگان</Link></p>
      </>
    );
  }

  async function toggle(next: VocabStatus) {
    const value = status === next ? null : next;
    await repo.setVocabStatus(word!.id, value);
    setStatus(value);
  }

  return (
    <>
      <div className="page-head">
        <h1 className="en">{word.word}</h1>
        <span className="badge">{levelLabel(word.level)} · یونیت {word.unit}</span>
      </div>
      <p className="lead">{word.meaningFa}</p>
      <section className="card lavender">
        <p className="en">
          <strong>{word.pos}</strong>{word.phonetic ? ` · ${word.phonetic}` : ""}
        </p>
        <p className="muted">{word.unitTitleFa} · <span className="en">{word.unitTitleEn}</span></p>
        <SpeakButton text={word.word} label={`Play pronunciation of ${word.word}`}>تلفظ واژه</SpeakButton>
        <hr className="divider" />
        <p className="en">{word.exampleEn}</p>
        <p>{word.exampleFa}</p>
        <SpeakButton text={word.exampleEn} label={`Play example sentence for ${word.word}`}>شنیدن مثال</SpeakButton>
      </section>
      {status === undefined ? <LoadingState /> : (
        <div className="row" style={{ justifyContent: "flex-start", marginTop: 14 }}>
          <button className="btn" aria-pressed={status === "saved"} onClick={() => void toggle("saved")}>
            <Icon name="bookmark" /> {status === "saved" ? "ذخیره‌شده" : "ذخیره برای مرور"}
          </button>
          <button className="btn" aria-pressed={status === "learned"} onClick={() => void toggle("learned")}>
            <Icon name="check" /> {status === "learned" ? "یاد گرفته‌ام" : "یاد گرفتم"}
          </button>
          <Link className="btn" to="/vocabulary/cards">بازگشت به فهرست</Link>
        </div>
      )}
    </>
  );
}
