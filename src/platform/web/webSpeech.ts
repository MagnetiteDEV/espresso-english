import {
  clampSpeechRate,
  profileAvailability,
  resolveVoice,
  SpeechUnavailableError,
  type ProfileAvailability,
  type SpeechPreferences,
  type SpeechService,
  type SpeechState,
} from "../../core/audio";

/**
 * Web Speech API adapter (PWA / browser / Capacitor WebView).
 * Only registered, known en-US voices are used — see core/audio registry.
 * If the selected profile has no such voice on this device, speak() rejects
 * with SpeechUnavailableError instead of substituting another voice.
 */
class WebSpeechAdapter implements SpeechService {
  private token = 0;
  private notify: ((state: SpeechState) => void) | null = null;

  private synth(): SpeechSynthesis | null {
    return typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis
      : null;
  }

  /** Voices often load asynchronously; wait for voiceschanged (bounded). */
  private async voices(): Promise<SpeechSynthesisVoice[]> {
    const synth = this.synth();
    if (!synth) return [];
    const current = synth.getVoices();
    if (current.length > 0) return current;
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        synth.removeEventListener("voiceschanged", onChange);
        resolve(synth.getVoices());
      }, 1500);
      const onChange = () => {
        const loaded = synth.getVoices();
        if (loaded.length > 0) {
          window.clearTimeout(timer);
          synth.removeEventListener("voiceschanged", onChange);
          resolve(loaded);
        }
      };
      synth.addEventListener("voiceschanged", onChange);
    });
  }

  async getAvailableProfiles(): Promise<ProfileAvailability[]> {
    return profileAvailability(await this.voices());
  }

  async speak(
    text: string,
    preferences: SpeechPreferences,
    onState?: (state: SpeechState) => void,
  ): Promise<void> {
    const synth = this.synth();
    const trimmed = text.trim();
    if (!synth || !trimmed) {
      onState?.("error");
      throw new SpeechUnavailableError(preferences.voiceProfile);
    }
    const voice = resolveVoice(await this.voices(), preferences.voiceProfile);
    if (!voice) {
      onState?.("error");
      throw new SpeechUnavailableError(preferences.voiceProfile);
    }
    this.stop(); // never overlap two utterances; previous owner goes idle
    const token = ++this.token;
    this.notify = onState ?? null;
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.voice = voice;
    utterance.lang = "en-US";
    utterance.rate = clampSpeechRate(preferences.rate);
    utterance.pitch = 1;
    utterance.onend = () => {
      if (this.token === token) { this.notify?.("idle"); this.notify = null; }
    };
    utterance.onerror = (event) => {
      if (this.token !== token) return;
      this.notify?.(event.error === "interrupted" || event.error === "canceled" ? "idle" : "error");
      this.notify = null;
    };
    onState?.("playing");
    synth.speak(utterance);
  }

  stop(): void {
    this.token++;
    this.synth()?.cancel();
    this.notify?.("idle");
    this.notify = null;
  }
}

export const speechService: SpeechService = new WebSpeechAdapter();
