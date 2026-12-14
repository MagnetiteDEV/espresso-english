import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import { LEVELS } from "../../core/types";
import { loadGrammarTests, loadVocabTests, loadVocabulary } from "../../data/bank";
import { EmptyState, LoadingState, pastelAt, TranslationFa } from "../../design-system/components";

interface ReviewItem { title: string; label: string; subFa: string; to: string }

/**
 * Review list from real local data: saved vocabulary cards plus wrong
 * answers from both quizzes. Titles are resolved against the JSON bank
 * (level files are cached after first load); unresolved legacy fixture
 * IDs from v0.1/v0.2 simply do not appear.
 */
export default function ReviewPage() {
  const [items, setItems] = useState<ReviewItem[] | null>(null);

  useEffect(() => {
    (async () => {
      const [vocab, vocabAttempts, grammarAttempts] = await Promise.all([
        repo.vocabStates(), repo.vocabularyAttempts(), repo.grammarAttempts(),
      ]);
      const savedIds = new Set(vocab.filter((s) => s.status === "saved").map((s) => s.id));
      const wrongVocabIds = new Set(vocabAttempts.flatMap((a) => a.wrongSourceIds));
      const wrongGrammarIds = new Set(grammarAttempts.flatMap((a) => a.wrongSourceIds));
      const list: ReviewItem[] = [];

      if (savedIds.size > 0) {
        for (const level of LEVELS) {
          if (savedIds.size === 0) break;
          const words = await loadVocabulary(level).catch(() => []);
          for (const word of words) {
            if (savedIds.delete(word.id)) {
              list.push({
                title: word.word,
                label: "Saved word",
                subFa: word.meaningFa,
                to: `/vocabulary/cards/${word.id}?level=${word.level}`,
              });
            }
          }
        }
      }
      if (wrongVocabIds.size > 0) {
        for (const level of LEVELS) {
          if (wrongVocabIds.size === 0) break;
          const questions = await loadVocabTests(level).catch(() => []);
          for (const q of questions) {
            if (wrongVocabIds.delete(q.id)) {
              list.push({
                title: q.sourceRef,
                label: "From Vocabulary Quiz mistakes",
                subFa: q.explanationFa,
                to: "/quizzes/vocabulary",
              });
            }
          }
        }
      }
      if (wrongGrammarIds.size > 0) {
        const questions = await loadGrammarTests().catch(() => []);
        for (const q of questions) {
          if (wrongGrammarIds.delete(q.id)) {
            list.push({
              title: q.sourceRef,
              label: "From Grammar Quiz mistakes",
                subFa: q.explanationFa,
              to: "/quizzes/grammar",
            });
          }
        }
      }
      setItems(list);
    })().catch(() => setItems([]));
  }, []);

  return (
    <>
      <div className="page-head"><h1>Review</h1></div>
      <p className="lead">Saved words and mistakes from the Vocabulary Quiz and Grammar Quiz.</p>
      {items === null ? <LoadingState /> : items.length === 0 ? (
        <EmptyState>Nothing to review yet. Save a word or take a quiz.</EmptyState>
      ) : (
        <div className="grid">
          {items.map((item, i) => (
            <article key={`${item.to}-${item.title}-${i}`} className={`card ${pastelAt(i)} feature-card`}>
              <h3>{item.title}</h3>
              <p className="muted">{item.label}</p>
              <TranslationFa className="muted">{item.subFa}</TranslationFa>
              <div className="card-actions">
                <Link className="btn" to={item.to}>Review</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
