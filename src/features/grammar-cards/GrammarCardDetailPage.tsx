import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SpeakButton } from "../../core/SpeakButton";
import { repo } from "../../core/repositories";
import { CONTENT_ERROR, loadGrammarCards, useAsync } from "../../data/bank";
import { EmptyState, Icon, LoadingState, TranslationFa } from "../../design-system/components";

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
  if (bank.status === "error") return <div className="card empty" role="alert">{CONTENT_ERROR}</div>;
  if (!card) {
    return (
      <>
        <EmptyState>This grammar card was not found.</EmptyState>
        <p><Link className="btn" to="/grammar/cards">Back to Grammar Cards</Link></p>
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
        <h1>{card.title}</h1>
        <span className="badge">{card.level} · Band {card.band}{read ? " · Read" : ""}</span>
      </div>
      <p className="lead">{card.category}</p>
      <TranslationFa className="lead">{card.titleFa} · {card.categoryFa}</TranslationFa>
      <section className="card mint">
        <TranslationFa>{card.ruleFa}</TranslationFa>
        <p><strong>{card.formula}</strong></p>
        <hr className="divider" />
        <p><strong>Examples</strong> — each sentence has its own play button:</p>
        <ul className="tight">
          {card.examples.map((example) => (
            <li key={example.en} className="example-row">
              <span>
                <span>{example.en}</span>
                <TranslationFa className="muted">{example.fa}</TranslationFa>
              </span>
              <SpeakButton text={example.en} label={`Play example sentence: ${example.en}`}>Listen</SpeakButton>
            </li>
          ))}
        </ul>
        <hr className="divider" />
        <p><strong>IELTS note:</strong></p>
        <TranslationFa>{card.ieltsNoteFa}</TranslationFa>
        <p><strong>Common error:</strong></p>
        <p>✗ {card.commonError}</p>
        <p>✓ {card.correction}</p>
      </section>
      {read === null ? <LoadingState /> : (
        <div className="card-actions" style={{ marginTop: 14 }}>
          <button className="btn" aria-pressed={read} onClick={() => void toggleRead()}>
            <Icon name="check" /> {read ? "Read" : "Mark as Read"}
          </button>
          <Link className="btn" to="/grammar/cards">Back to List</Link>
        </div>
      )}
    </>
  );
}
