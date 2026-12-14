import type { SpeechVoiceProfile } from "./types";

export type { SpeechVoiceProfile };

export interface SpeechPreferences {
  voiceProfile: SpeechVoiceProfile;
  rate: number;
  locale: "en-US";
}

export const SPEECH_RATE_MIN = 0.7;
export const SPEECH_RATE_MAX = 1.3;
export const SPEECH_RATE_STEP = 0.05;
export const DEFAULT_SPEECH_PREFERENCES: SpeechPreferences = {
  voiceProfile: "american-en-female",
  rate: 1,
  locale: "en-US",
};

/** Clamp to 0.70–1.30 and snap to the 0.05 step. Non-finite input -> 1.00. */
export function clampSpeechRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  const clamped = Math.min(SPEECH_RATE_MAX, Math.max(SPEECH_RATE_MIN, rate));
  return Math.round((Math.round(clamped / SPEECH_RATE_STEP) * SPEECH_RATE_STEP) * 100) / 100;
}

export function isSpeechVoiceProfile(value: unknown): value is SpeechVoiceProfile {
  return value === "american-en-female" || value === "american-en-male";
}

export function normalizeSpeechPreferences(raw: unknown): SpeechPreferences {
  const src = (raw && typeof raw === "object") ? raw as Record<string, unknown> : {};
  return {
    voiceProfile: isSpeechVoiceProfile(src.voiceProfile)
      ? src.voiceProfile
      : DEFAULT_SPEECH_PREFERENCES.voiceProfile,
    rate: clampSpeechRate(typeof src.rate === "number" ? src.rate : Number.NaN),
    locale: "en-US",
  };
}

/**
 * Known-voice registry.
 *
 * The Web Speech API exposes only a voice name and a language tag — there is
 * no gender field. Guessing gender from an arbitrary name would be dishonest,
 * so a profile is available ONLY when the device exposes one of these exact,
 * well-known en-US voices. Anything else (unknown names, en-GB, other
 * locales) is rejected and the profile is reported unavailable; we never
 * silently substitute the other profile or a non-American voice.
 *
 * Female en-US: Microsoft Zira / Aria / Jenny (Windows/Edge), Samantha and
 * Victoria (Apple). Male en-US: Microsoft David / Guy / Christopher / Eric
 * (Windows/Edge), Alex / Fred / Tom (Apple). "Google US English" is
 * deliberately NOT registered: its name carries no gender guarantee across
 * platforms, so claiming it as the female profile would be a guess.
 */
export const KNOWN_VOICES: Record<SpeechVoiceProfile, readonly string[]> = {
  "american-en-female": [
    "Microsoft Zira",
    "Microsoft Aria",
    "Microsoft Jenny",
    "Samantha",
    "Victoria",
  ],
  "american-en-male": [
    "Microsoft David",
    "Microsoft Guy",
    "Microsoft Christopher",
    "Microsoft Eric",
    "Alex",
    "Fred",
    "Tom",
  ],
};

export interface VoiceLike {
  name: string;
  lang: string;
}

export function normalizeLang(lang: string): string {
  return lang.replace(/_/g, "-").toLowerCase();
}

function nameMatches(voiceName: string, registryName: string): boolean {
  const name = voiceName.trim().toLowerCase();
  const base = registryName.toLowerCase();
  if (name === base) return true;
  // e.g. "Microsoft David - English (United States)", "Microsoft Zira Desktop"
  return name.startsWith(base) && !/[a-z]/.test(name.charAt(base.length));
}

/**
 * Resolve a profile to a concrete device voice, or null when no registered
 * en-US voice for that profile exists. A voice can never satisfy both
 * profiles because the registry lists are disjoint.
 */
export function resolveVoice<T extends VoiceLike>(
  voices: readonly T[],
  profile: SpeechVoiceProfile,
): T | null {
  const american = voices.filter((v) => normalizeLang(v.lang) === "en-us");
  for (const registryName of KNOWN_VOICES[profile]) {
    const match = american.find((v) => nameMatches(v.name, registryName));
    if (match) return match;
  }
  return null;
}

export interface ProfileAvailability {
  profile: SpeechVoiceProfile;
  available: boolean;
  /** Actual device voice name, shown in settings for transparency. */
  voiceName: string | null;
}

export function profileAvailability(voices: readonly VoiceLike[]): ProfileAvailability[] {
  return (Object.keys(KNOWN_VOICES) as SpeechVoiceProfile[]).map((profile) => {
    const voice = resolveVoice(voices, profile);
    return { profile, available: voice !== null, voiceName: voice?.name ?? null };
  });
}

export class SpeechUnavailableError extends Error {
  constructor(public profile: SpeechVoiceProfile) {
    super(
      profile === "american-en-female"
        ? "No female American English (en-US) voice was found on this device; no other voice will be substituted."
        : "No male American English (en-US) voice was found on this device; no other voice will be substituted.",
    );
    this.name = "SpeechUnavailableError";
  }
}

/** Provider-agnostic speech contract. Domain/UI never touch a concrete TTS. */
export interface SpeechService {
  getAvailableProfiles(): Promise<ProfileAvailability[]>;
  speak(text: string, preferences: SpeechPreferences, onState?: (state: SpeechState) => void): Promise<void>;
  stop(): void;
}

export type SpeechState = "idle" | "playing" | "error";
