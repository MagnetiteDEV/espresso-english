import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SpeakButton } from "../../core/SpeakButton";
import { repo } from "../../core/repositories";
import { CONTENT_ERROR_FA, loadGrammarCards, useAsync } from "../../data/bank";
import { EmptyState, Icon, LoadingState } from "../../design-system/components";

export default function GrammarCardDetailPage() {
  const { cardId } = useParams();
  const bank = useAsync(loadGrammarCards, []);
  const [read, setRead] = useState<boolean | null>(null);
  const card = bank.status === "ready" ? bank.data.find((c) => c.id === cardId) : undefined;

  useEffect(() => {
    if (!card) return;
    repo.grammarStates()
      .then((rows) => setRead(rows.find((r) => r.id === card.id)?.read ?? false))
      .catch(() => setRead(false));
  }, [card]);

  if (bank.status === "loading") return <LoadingState />;
  if (bank.status === "error") return <div className="card empty" role="alert">{CONTENT_ERROR_FA}</div>;
  if (!card) {
    return (
      <>
        <EmptyState>این کارت گرامر پیدا نشد.</EmptyState>
        <p><Link className="btn" to="/grammar/cards">بازگشت به کارت‌های گرامر</Link></p>
      </>
    );
  }

  async function toggleRead() {
    const next = !read;
    await repo.setGrammarRead(card!.id, next);
    setRead(next);
  }

  return (
    <>
      <div className="page-head">
        <h1 className="en">{card.title}</h1>
        <span className="badge">{card.level} · Band {card.band}{read ? " · خوانده‌شده" : ""}</span>
      </div>
      <p className="lead">{card.titleFa} · {card.categoryFa} (<span className="en">{card.category}</span>)</p>
      <section className="card mint">
        <p>{card.ruleFa}</p>
        <p className="en"><strong>{card.formula}</strong></p>
        <hr className="divider" />
        <p><strong>مثال‌ها</strong> — هر جمله دکمه پخش خودش را دارد:</p>
        <ul className="tight">
          {card.examples.map((example) => (
            <li key={example.en} className="example-row">
              <span>
                <span className="en">{example.en}</span>
                <br />
                <span className="muted">{example.fa}</span>
              </span>
              <SpeakButton text={example.en} label={`Play example sentence: ${example.en}`}>شنیدن</SpeakButton>
            </li>
          ))}
        </ul>
        <hr className="divider" />
        <p><strong>نکته IELTS:</strong> {card.ieltsNoteFa}</p>
        <p><strong>خطای رایج:</strong></p>
        <p className="en">✗ {card.commonError}</p>
        <p className="en">✓ {card.correction}</p>
      </section>
      {read === null ? <LoadingState /> : (
        <div className="row" style={{ justifyContent: "flex-start", marginTop: 14 }}>
          <button className="btn" aria-pressed={read} onClick={() => void toggleRead()}>
            <Icon name="check" /> {read ? "خواندم، بلدم" : "علامت خوانده‌شده"}
          </button>
          <Link className="btn" to="/grammar/cards">بازگشت به فهرست</Link>
        </div>
      )}
    </>
  );
}
