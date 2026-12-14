import { Capacitor } from "@capacitor/core";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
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
 * Speech adapters.
 * Web (PWA/browser): a registered known en-US voice for the selected profile
 * is preferred (see core/audio registry); if none exists on this device, any
 * other en-US voice on the device is used as a fallback (user-ordered in
 * v0.5) — never a non-American voice. Settings copy states this plainly.
 * Native (Capacitor APK): the Android system TTS engine speaks en-US; that
 * is the "female" profile slot, honestly labeled as the system voice, and
 * the male profile is reported unavailable.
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
    const all = await this.voices();
    const voice = resolveVoice(all, preferences.voiceProfile)
      ?? all.find((v) => v.lang.replace("_", "-").toLowerCase() === "en-us");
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

class NativeSpeechAdapter implements SpeechService {
  private token = 0;
  private notify: ((state: SpeechState) => void) | null = null;

  async getAvailableProfiles(): Promise<ProfileAvailability[]> {
    return [
      { profile: "american-en-female", available: true, voiceName: "Android system voice (en-US)" },
      { profile: "american-en-male", available: false, voiceName: null },
    ];
  }

  async speak(
    text: string,
    preferences: SpeechPreferences,
    onState?: (state: SpeechState) => void,
  ): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) {
      onState?.("error");
      throw new SpeechUnavailableError(preferences.voiceProfile);
    }
    this.stop();
    const token = ++this.token;
    this.notify = onState ?? null;
    onState?.("playing");
    // Not awaited, so Stop stays responsive while the engine speaks.
    TextToSpeech.speak({ text: trimmed, lang: "en-US", rate: clampSpeechRate(preferences.rate) })
      .then(() => { if (token === this.token) { onState?.("idle"); this.notify = null; } })
      .catch(() => { if (token === this.token) { onState?.("error"); this.notify = null; } });
  }

  stop(): void {
    this.token++;
    void TextToSpeech.stop().catch(() => {});
    this.notify?.("idle");
    this.notify = null;
  }
}

export const speechService: SpeechService = Capacitor.isNativePlatform()
  ? new NativeSpeechAdapter()
  : new WebSpeechAdapter();
