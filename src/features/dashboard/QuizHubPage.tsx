import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import { formatNumber, LoadingState } from "../../design-system/components";

/** Hub only: the two quizzes themselves are independent features/routes. */
export default function QuizHubPage() {
  const [counts, setCounts] = useState<{ vocab: number; grammar: number } | null>(null);

  useEffect(() => {
    Promise.all([repo.vocabularyAttempts(), repo.grammarAttempts()])
      .then(([vocab, grammar]) => setCounts({ vocab: vocab.length, grammar: grammar.length }))
      .catch(() => setCounts({ vocab: 0, grammar: 0 }));
  }, []);

  return (
    <>
      <div className="page-head"><h1>Quizzes</h1></div>
      <p className="lead">The Vocabulary Quiz and Grammar Quiz are independent and keep separate histories.</p>
      {counts === null ? <LoadingState /> : (
        <div className="grid grid-2">
          <section className="card lavender feature-card">
            <h3>Vocabulary Quiz</h3>
            <p className="muted">{formatNumber(counts.vocab)} recorded {counts.vocab === 1 ? "attempt" : "attempts"}</p>
            <div className="card-actions">
              <Link className="btn primary" to="/quizzes/vocabulary">Start Vocabulary Quiz</Link>
            </div>
          </section>
          <section className="card mint feature-card">
            <h3>Grammar Quiz</h3>
            <p className="muted">{formatNumber(counts.grammar)} recorded {counts.grammar === 1 ? "attempt" : "attempts"}</p>
            <div className="card-actions">
              <Link className="btn primary" to="/quizzes/grammar">Start Grammar Quiz</Link>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
