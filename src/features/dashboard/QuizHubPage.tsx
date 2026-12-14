import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import { LoadingState } from "../../design-system/components";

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
      <div className="page-head"><h1>آزمون‌ها</h1></div>
      <p className="lead">آزمون واژگان و آزمون گرامر دو بخش مستقل‌اند و تاریخچه جدا دارند.</p>
      {counts === null ? <LoadingState /> : (
        <div className="grid grid-2">
          <section className="card lavender">
            <h3>آزمون واژگان</h3>
            <p className="muted en">Vocabulary Quiz</p>
            <p className="muted">{counts.vocab} تلاش ثبت‌شده</p>
            <Link className="btn primary" to="/quizzes/vocabulary">شروع آزمون واژگان</Link>
          </section>
          <section className="card mint">
            <h3>آزمون گرامر</h3>
            <p className="muted en">Grammar Quiz</p>
            <p className="muted">{counts.grammar} تلاش ثبت‌شده</p>
            <Link className="btn primary" to="/quizzes/grammar">شروع آزمون گرامر</Link>
          </section>
        </div>
      )}
    </>
  );
}
