import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { repo } from "../../core/repositories";
import type { ContentManifest } from "../../core/types";
import { loadManifest } from "../../data/bank";
import { LoadingState, ProgressBar } from "../../design-system/components";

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
          ...vocabAttempts.flatMap((a) => a.wrongSourceIds),
          ...grammarAttempts.flatMap((a) => a.wrongSourceIds),
        ]);
        setManifest(mf);
        setStats({
          learned: vocab.filter((s) => s.status === "learned").length,
          saved: vocab.filter((s) => s.status === "saved").length,
          read: grammar.filter((s) => s.read).length,
          vocabAttempts: vocabAttempts.length,
          vocabLast: vocabAttempts[0] ? `${vocabAttempts[0].score} از ${vocabAttempts[0].total}` : null,
          grammarAttempts: grammarAttempts.length,
          grammarLast: grammarAttempts[0] ? `${grammarAttempts[0].score} از ${grammarAttempts[0].total}` : null,
          draftsInProgress: drafts.filter((d) => d.text.trim() && d.status === "draft").length,
          wrongCount: wrong.size,
        });
      } catch {
        setError("خواندن پیشرفت از دیتابیس محلی ناموفق بود. صفحه را دوباره بارگذاری کن.");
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
        بانک IELTS از A1 تا C2 و مسیر واژگان IELTS — پنج بخش مستقل، آفلاین و روی همین دستگاه.
      </p>

      <section className="card lavender" style={{ marginBottom: 14 }}>
        <h2>پیشرفت تو</h2>
        <ProgressBar
          value={c ? (stats.learned / c.vocabularyTotal) * 100 : 0}
          label="پیشرفت واژگان"
        />
        <p className="muted">
          {stats.learned} از {c ? c.vocabularyTotal.toLocaleString("fa-IR") : "…"} واژه یاد گرفته‌شده
          {c ? ` · ${stats.read} از ${c.grammarCards} کارت گرامر خوانده‌شده` : ""}
        </p>
      </section>

      <div className="grid grid-2">
        <section className="card lavender">
          <h3>کارت‌های واژگان</h3>
          <p className="muted en">Vocabulary Cards</p>
          <p className="muted">
            {c ? `${c.vocabularyTotal.toLocaleString("fa-IR")} واژه (A1 تا C2 + واژگان IELTS)` : "در حال بارگذاری…"}
            {" · "}{stats.learned} یاد گرفته‌شده
          </p>
          <Link className="btn" to="/vocabulary/cards">Vocabulary Cards</Link>
        </section>
        <section className="card mint">
          <h3>کارت‌های گرامر</h3>
          <p className="muted en">Grammar Cards</p>
          <p className="muted">
            {c ? `${c.grammarCards} کارت در ${c.grammarCategories.length} دسته` : "در حال بارگذاری…"}
            {" · "}{stats.read} خوانده‌شده
          </p>
          {c && <ProgressBar value={(stats.read / c.grammarCards) * 100} label="پیشرفت گرامر" />}
          <p style={{ marginTop: 12 }}><Link className="btn" to="/grammar/cards">Grammar Cards</Link></p>
        </section>
        <section className="card pink">
          <h3>آزمون واژگان</h3>
          <p className="muted en">Vocabulary Quiz</p>
          <p className="muted">
            {c ? `${c.vocabTestsTotal.toLocaleString("fa-IR")} سؤال در بانک · ` : ""}
            {stats.vocabAttempts === 0 ? "هنوز تلاشی ثبت نشده." : `${stats.vocabAttempts} تلاش · آخرین نتیجه: ${stats.vocabLast}`}
          </p>
          <Link className="btn" to="/quizzes/vocabulary">Vocabulary Quiz</Link>
        </section>
        <section className="card lavender">
          <h3>آزمون گرامر</h3>
          <p className="muted en">Grammar Quiz</p>
          <p className="muted">
            {c ? `${c.grammarTests} سؤال در بانک · ` : ""}
            {stats.grammarAttempts === 0 ? "هنوز تلاشی ثبت نشده." : `${stats.grammarAttempts} تلاش · آخرین نتیجه: ${stats.grammarLast}`}
          </p>
          <Link className="btn" to="/quizzes/grammar">Grammar Quiz</Link>
        </section>
        <section className="card mint">
          <h3>تسک‌های نوشتاری</h3>
          <p className="muted en">Writing Tasks</p>
          <p className="muted">
            {c ? `${c.writingPrompts} تسک IELTS · ` : ""}
            {stats.draftsInProgress > 0
              ? `${stats.draftsInProgress} پیش‌نویس ناتمام داری.`
              : "پیش‌نویس ناتمامی نداری."}
          </p>
          <Link className="btn" to="/writing/tasks">Writing Tasks</Link>
        </section>
        <section className="card">
          <h3>مرور و صدا</h3>
          <p className="muted">
            {reviewCount > 0 ? `${reviewCount} مورد برای مرور داری.` : "موردی برای مرور نیست."}
          </p>
          <div className="row" style={{ justifyContent: "flex-start" }}>
            <Link className="btn" to="/review">مشاهده مرور</Link>
            <Link className="btn" to="/settings/audio">تنظیمات صدا</Link>
          </div>
        </section>
      </div>
    </>
  );
}
