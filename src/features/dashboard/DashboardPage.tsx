import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import type { ContentManifest } from "../../core/types";
import { loadManifest } from "../../data/bank";
import { formatNumber, LoadingState, ProgressBar } from "../../design-system/components";
import { unresolvedWrongIds } from "../../shared/assessment-engine/engine";

interface Stats {
  learned: number;
  saved: number;
  read: number;
  vocabAttempts: number;
  vocabLast: string | null;
  grammarAttempts: number;
  grammarLast: string | null;
  draftsInProgress: number;
  wrongCount: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [manifest, setManifest] = useState<ContentManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [vocab, grammar, vocabAttempts, grammarAttempts, drafts, mf] = await Promise.all([
          repo.vocabStates(), repo.grammarStates(),
          repo.vocabularyAttempts(), repo.grammarAttempts(), repo.drafts(),
          loadManifest().catch(() => null),
        ]);
        const wrong = new Set([
          ...unresolvedWrongIds(vocabAttempts),
          ...unresolvedWrongIds(grammarAttempts),
        ]);
        setManifest(mf);
        setStats({
          learned: vocab.filter((s) => s.status === "learned").length,
          saved: vocab.filter((s) => s.status === "saved").length,
          read: grammar.filter((s) => s.read).length,
          vocabAttempts: vocabAttempts.length,
          vocabLast: vocabAttempts[0] ? `${vocabAttempts[0].score} of ${vocabAttempts[0].total}` : null,
          grammarAttempts: grammarAttempts.length,
          grammarLast: grammarAttempts[0] ? `${grammarAttempts[0].score} of ${grammarAttempts[0].total}` : null,
          draftsInProgress: drafts.filter((d) => d.text.trim() && d.status === "draft").length,
          wrongCount: wrong.size,
        });
      } catch {
        setError("Could not read your progress from the local database. Please reload the page.");
      }
    })();
  }, []);

  if (error) return <div className="card empty" role="alert">{error}</div>;
  if (!stats) return <LoadingState />;

  const c = manifest?.counts;
  const reviewCount = stats.saved + stats.wrongCount;
  return (
    <>
      <div className="page-head"><h1>Espresso English</h1></div>
      <p className="lead">
        IELTS bank from A1 to C2 plus the IELTS Vocabulary track — five independent sections, offline and on this device.
      </p>

      <section className="card lavender" style={{ marginBottom: 14 }}>
        <h2>Your progress</h2>
        <ProgressBar
          value={c ? (stats.learned / c.vocabularyTotal) * 100 : 0}
          label="Vocabulary progress"
        />
        <p className="muted">
          {formatNumber(stats.learned)} of {c ? formatNumber(c.vocabularyTotal) : "…"} words learned
          {c ? ` · ${formatNumber(stats.read)} of ${formatNumber(c.grammarCards)} grammar cards read` : ""}
        </p>
      </section>

      <div className="grid grid-2">
        <section className="card lavender feature-card">
          <h3>Vocabulary Cards</h3>
          <p className="muted">
            {c ? `${formatNumber(c.vocabularyTotal)} words (A1 to C2 + IELTS Vocabulary)` : "Loading…"}
            {" · "}{formatNumber(stats.learned)} learned
          </p>
          <div className="card-actions">
            <Link className="btn" to="/vocabulary/cards">Open Vocabulary Cards</Link>
          </div>
        </section>
        <section className="card mint feature-card">
          <h3>Grammar Cards</h3>
          <p className="muted">
            {c ? `${formatNumber(c.grammarCards)} cards in ${formatNumber(c.grammarCategories.length)} categories` : "Loading…"}
            {" · "}{formatNumber(stats.read)} read
          </p>
          {c && <ProgressBar value={(stats.read / c.grammarCards) * 100} label="Grammar progress" />}
          <div className="card-actions">
            <Link className="btn" to="/grammar/cards">Open Grammar Cards</Link>
          </div>
        </section>
        <section className="card pink feature-card">
          <h3>Vocabulary Quiz</h3>
          <p className="muted">
            {c ? `${formatNumber(c.vocabTestsTotal)} questions in the bank · ` : ""}
            {stats.vocabAttempts === 0 ? "No attempts yet." : `${formatNumber(stats.vocabAttempts)} ${stats.vocabAttempts === 1 ? "attempt" : "attempts"} · Last result: ${stats.vocabLast}`}
          </p>
          <div className="card-actions">
            <Link className="btn" to="/quizzes/vocabulary">Start Vocabulary Quiz</Link>
          </div>
        </section>
        <section className="card lavender feature-card">
          <h3>Grammar Quiz</h3>
          <p className="muted">
            {c ? `${formatNumber(c.grammarTests)} questions in the bank · ` : ""}
            {stats.grammarAttempts === 0 ? "No attempts yet." : `${formatNumber(stats.grammarAttempts)} ${stats.grammarAttempts === 1 ? "attempt" : "attempts"} · Last result: ${stats.grammarLast}`}
          </p>
          <div className="card-actions">
            <Link className="btn" to="/quizzes/grammar">Start Grammar Quiz</Link>
          </div>
        </section>
        <section className="card mint feature-card">
          <h3>Writing Tasks</h3>
          <p className="muted">
            {c ? `${formatNumber(c.writingPrompts)} IELTS tasks · ` : ""}
            {stats.draftsInProgress > 0
              ? `You have ${formatNumber(stats.draftsInProgress)} unfinished ${stats.draftsInProgress === 1 ? "draft" : "drafts"}.`
              : "No unfinished drafts."}
          </p>
          <div className="card-actions">
            <Link className="btn" to="/writing/tasks">Open Writing Tasks</Link>
          </div>
        </section>
        <section className="card feature-card">
          <h3>Review &amp; Audio</h3>
          <p className="muted">
            {reviewCount > 0 ? `You have ${formatNumber(reviewCount)} ${reviewCount === 1 ? "item" : "items"} to review.` : "Nothing to review right now."}
          </p>
          <div className="card-actions">
            <Link className="btn" to="/review">Open Review</Link>
            <Link className="btn" to="/settings/audio">Audio Settings</Link>
          </div>
        </section>
      </div>
    </>
  );
}
