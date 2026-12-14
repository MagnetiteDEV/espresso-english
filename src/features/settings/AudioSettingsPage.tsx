import { useEffect, useRef, useState } from "react";
import {
  clampSpeechRate,
  SPEECH_RATE_MAX,
  SPEECH_RATE_MIN,
  SPEECH_RATE_STEP,
  type ProfileAvailability,
  type SpeechPreferences,
  type SpeechState,
  type SpeechVoiceProfile,
} from "../../core/audio";
import { repo } from "../../core/repositories";
import { Icon, LoadingState } from "../../design-system/components";
import { speechService } from "../../platform/web/webSpeech";

const PREVIEW_TEXT = "Hello, let's practice English together.";
const PROFILE_LABELS: Record<SpeechVoiceProfile, { fa: string; en: string }> = {
  "american-en-female": { fa: "صدای زن", en: "Female — American English" },
  "american-en-male": { fa: "صدای مرد", en: "Male — American English" },
};

export default function AudioSettingsPage() {
  const [prefs, setPrefs] = useState<SpeechPreferences | null>(null);
  const [profiles, setProfiles] = useState<ProfileAvailability[] | null>(null);
  const [previewState, setPreviewState] = useState<SpeechState>("idle");
  const [error, setError] = useState<string | null>(null);
  const playingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([repo.getAudioPreferences(), speechService.getAvailableProfiles()])
      .then(([saved, available]) => {
        if (cancelled) return;
        setPrefs(saved);
        setProfiles(available);
      })
      .catch(() => { if (!cancelled) setError("خواندن تنظیمات صدا ناموفق بود."); });
    return () => {
      cancelled = true;
      if (playingRef.current) speechService.stop();
    };
  }, []);

  async function update(next: SpeechPreferences) {
    const normalized = { ...next, rate: clampSpeechRate(next.rate) };
    setPrefs(normalized);
    try {
      await repo.saveAudioPreferences(normalized);
    } catch {
      setError("ذخیره تنظیمات صدا ناموفق بود.");
    }
  }

  async function preview() {
    if (!prefs) return;
    if (previewState === "playing") {
      speechService.stop();
      return;
    }
    setError(null);
    try {
      await speechService.speak(PREVIEW_TEXT, prefs, (next) => {
        playingRef.current = next === "playing";
        setPreviewState(next);
      });
    } catch (err) {
      playingRef.current = false;
      setPreviewState("error");
      setError(err instanceof Error ? err.message : "پخش نمونه ناموفق بود.");
    }
  }

  if (!prefs || !profiles) {
    return error ? <div className="card empty" role="alert">{error}</div> : <LoadingState />;
  }

  const selected = profiles.find((p) => p.profile === prefs.voiceProfile);

  return (
    <>
      <div className="page-head"><h1>صدا و تلفظ</h1><span className="badge en">Settings · Audio</span></div>
      <p className="lead">
        دو پروفایل صدای آمریکایی (en-US)؛ فقط وقتی روی دستگاه صدای واقعی شناخته‌شده‌ای برای هر پروفایل باشد فعال می‌شود.
        اگر پروفایلی روی این دستگاه نباشد، صدای دیگری بی‌صدا جایگزین نمی‌شود.
      </p>

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>انتخاب صدا</h2>
        <div className="grid grid-2" role="radiogroup" aria-label="انتخاب صدای آمریکایی">
          {profiles.map(({ profile, available, voiceName }) => {
            const isSelected = prefs.voiceProfile === profile;
            return (
              <button
                key={profile}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={!available}
                className={`voice-option${isSelected ? " selected" : ""}`}
                onClick={() => void update({ ...prefs, voiceProfile: profile })}
              >
                <strong>{PROFILE_LABELS[profile].fa}</strong>
                <span className="en">{PROFILE_LABELS[profile].en}</span>
                {available ? (
                  <span className="muted en">{voiceName}</span>
                ) : (
                  <span className="muted">روی این دستگاه در دسترس نیست</span>
                )}
              </button>
            );
          })}
        </div>
        {selected && !selected.available && (
          <p role="alert" style={{ marginTop: 12 }}>
            پروفایل ذخیره‌شده‌ات روی این دستگاه پیدا نشد. برای شنیدن صدا، پروفایل در دسترس را انتخاب کن؛
            انتخابت خودکار عوض نمی‌شود.
          </p>
        )}
      </section>

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>سرعت خواندن</h2>
        <label htmlFor="speech-rate" className="row">
          <span>سرعت صدا</span>
          <strong className="en" aria-live="polite">{prefs.rate.toFixed(2)}x</strong>
        </label>
        <input
          id="speech-rate"
          type="range"
          min={SPEECH_RATE_MIN}
          max={SPEECH_RATE_MAX}
          step={SPEECH_RATE_STEP}
          value={prefs.rate}
          aria-label="سرعت خواندن صدا"
          aria-valuetext={`${prefs.rate.toFixed(2)} برابر`}
          onChange={(e) => void update({ ...prefs, rate: Number(e.target.value) })}
          style={{ width: "100%", minHeight: 44 }}
        />
        <div className="row muted en"><span>{SPEECH_RATE_MIN.toFixed(2)}x</span><span>{SPEECH_RATE_MAX.toFixed(2)}x</span></div>
      </section>

      <section className="card lavender">
        <h2>پیش‌نمایش</h2>
        <p className="en">{PREVIEW_TEXT}</p>
        <div className="row" style={{ justifyContent: "flex-start" }}>
          <button
            type="button"
            className="btn primary"
            disabled={!selected?.available}
            aria-label={previewState === "playing" ? "Stop preview" : "Play preview with selected voice"}
            aria-pressed={previewState === "playing"}
            onClick={() => void preview()}
          >
            <Icon name="volume" /> {previewState === "playing" ? "توقف (Stop)" : "پخش نمونه (Preview)"}
          </button>
          {previewState === "playing" && <span role="status">در حال پخش…</span>}
        </div>
        {error && <p role="alert">{error}</p>}
        <p className="muted" style={{ marginTop: 12 }}>
          صدا از موتور گفتار همین دستگاه می‌آید و به مرورگر/گوشی بستگی دارد؛ روی همه دستگاه‌ها یکسان نیست.
          یکسان‌بودن قطعی صدای مرد و زن در همه دستگاه‌ها فقط با سرویس TTS سمت سرور و Voice ID ثابت ممکن است.
        </p>
      </section>
    </>
  );
}
