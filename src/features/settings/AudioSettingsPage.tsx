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
const PROFILE_LABELS: Record<SpeechVoiceProfile, string> = {
  "american-en-female": "Female — American English",
  "american-en-male": "Male — American English",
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
      .catch(() => { if (!cancelled) setError("Could not load audio settings."); });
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
      setError("Could not save audio settings.");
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
      setError(err instanceof Error ? err.message : "Preview playback failed.");
    }
  }

  if (!prefs || !profiles) {
    return error ? <div className="card empty" role="alert">{error}</div> : <LoadingState />;
  }

  const selected = profiles.find((p) => p.profile === prefs.voiceProfile);

  return (
    <>
      <div className="page-head"><h1>Audio Settings</h1><span className="badge">Settings · Audio</span></div>
      <p className="lead">
        Two American English (en-US) voice profiles; each is enabled only when this device
        has a real, recognized voice for it. If a profile is unavailable here, no other
        voice is silently substituted.
      </p>

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>Voice</h2>
        <div className="grid grid-2" role="radiogroup" aria-label="Choose an American English voice">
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
                <strong>{PROFILE_LABELS[profile]}</strong>
                {available ? (
                  <span className="muted">{voiceName}</span>
                ) : (
                  <span className="muted">Voice unavailable on this device</span>
                )}
              </button>
            );
          })}
        </div>
        {selected && !selected.available && (
          <p role="alert" style={{ marginTop: 12 }}>
            Your saved profile was not found on this device. Choose an available profile to
            hear audio; your selection is not changed automatically.
          </p>
        )}
      </section>

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>Speaking Speed</h2>
        <label htmlFor="speech-rate" className="row">
          <span>Speaking speed</span>
          <strong aria-live="polite">{prefs.rate.toFixed(2)}x</strong>
        </label>
        <input
          id="speech-rate"
          type="range"
          min={SPEECH_RATE_MIN}
          max={SPEECH_RATE_MAX}
          step={SPEECH_RATE_STEP}
          value={prefs.rate}
          aria-label="Speaking speed"
          aria-valuetext={`${prefs.rate.toFixed(2)} times`}
          onChange={(e) => void update({ ...prefs, rate: Number(e.target.value) })}
          style={{ width: "100%", minHeight: 44 }}
        />
        <div className="row muted"><span>{SPEECH_RATE_MIN.toFixed(2)}x</span><span>{SPEECH_RATE_MAX.toFixed(2)}x</span></div>
      </section>

      <section className="card lavender">
        <h2>Preview</h2>
        <p>{PREVIEW_TEXT}</p>
        <div className="row" style={{ justifyContent: "flex-start" }}>
          <button
            type="button"
            className="btn primary"
            disabled={!selected?.available}
            aria-label={previewState === "playing" ? "Stop preview" : "Preview voice"}
            aria-pressed={previewState === "playing"}
            onClick={() => void preview()}
          >
            <Icon name="volume" /> {previewState === "playing" ? "Stop preview" : "Preview voice"}
          </button>
          {previewState === "playing" && <span role="status">Playing…</span>}
        </div>
        {error && <p role="alert">{error}</p>}
        <p className="muted" style={{ marginTop: 12 }}>
          The selected voice is provided by this device and may vary by browser or operating
          system. Guaranteed identical male and female voices on every device would require a
          server-side TTS service with fixed voice IDs.
        </p>
      </section>
    </>
  );
}
