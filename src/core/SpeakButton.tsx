import { useEffect, useRef, useState } from "react";
import { Icon } from "../design-system/components";
import { speechService } from "../platform/web/webSpeech";
import type { SpeechState } from "./audio";
import { repo } from "./repositories";

/**
 * Play/stop button bound to the saved audio preferences.
 * Stops previous speech, stops on unmount (route change), and surfaces an
 * honest error when the selected profile is unavailable on this device.
 */
export function SpeakButton({
  text,
  label,
  children = "Listen",
}: {
  text: string;
  /** English label, e.g. "Play pronunciation of morning". */
  label: string;
  children?: string;
}) {
  const [state, setState] = useState<SpeechState>("idle");
  const [error, setError] = useState<string | null>(null);
  const playingRef = useRef(false);

  useEffect(() => () => {
    if (playingRef.current) speechService.stop();
  }, []);

  async function toggle() {
    if (state === "playing") {
      speechService.stop();
      return;
    }
    setError(null);
    try {
      const preferences = await repo.getAudioPreferences();
      await speechService.speak(text, preferences, (next) => {
        playingRef.current = next === "playing";
        setState(next);
      });
    } catch (err) {
      playingRef.current = false;
      setState("error");
      setError(err instanceof Error ? err.message : "Audio playback failed.");
    }
  }

  return (
    <span className="speak-wrap">
      <button
        type="button"
        className="btn"
        disabled={!text.trim()}
        aria-label={state === "playing" ? `Stop pronunciation` : label}
        aria-pressed={state === "playing"}
        onClick={() => void toggle()}
      >
        <Icon name="volume" />
        {state === "playing" ? "Stop" : children}
      </button>
      {error && <span className="speak-error" role="alert">{error}</span>}
    </span>
  );
}
