import { describe, expect, it } from "vitest";
import {
  clampSpeechRate,
  isSpeechVoiceProfile,
  normalizeSpeechPreferences,
  profileAvailability,
  resolveVoice,
  type VoiceLike,
} from "./audio";

const voice = (name: string, lang: string): VoiceLike => ({ name, lang });

describe("clampSpeechRate", () => {
  it("clamps to 0.70–1.30 and snaps to 0.05 steps", () => {
    expect(clampSpeechRate(0.1)).toBeCloseTo(0.7);
    expect(clampSpeechRate(2)).toBeCloseTo(1.3);
    expect(clampSpeechRate(0.85)).toBeCloseTo(0.85);
    expect(clampSpeechRate(0.87)).toBeCloseTo(0.85);
    expect(clampSpeechRate(1)).toBe(1);
  });
  it("falls back to 1.00 for non-finite input", () => {
    expect(clampSpeechRate(Number.NaN)).toBe(1);
    expect(clampSpeechRate(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe("profile validation", () => {
  it("accepts only the two American profiles", () => {
    expect(isSpeechVoiceProfile("american-en-female")).toBe(true);
    expect(isSpeechVoiceProfile("american-en-male")).toBe(true);
    expect(isSpeechVoiceProfile("british-en-female")).toBe(false);
    expect(isSpeechVoiceProfile(undefined)).toBe(false);
  });
  it("normalizes stored preferences and rejects junk", () => {
    expect(normalizeSpeechPreferences({ voiceProfile: "american-en-male", rate: 5 }))
      .toEqual({ voiceProfile: "american-en-male", rate: 1.3, locale: "en-US" });
    expect(normalizeSpeechPreferences({ voiceProfile: "x", rate: "fast" }))
      .toEqual({ voiceProfile: "american-en-female", rate: 1, locale: "en-US" });
    expect(normalizeSpeechPreferences(null).rate).toBe(1);
  });
});

describe("known-voice registry matching", () => {
  it("resolves exact known en-US voices, including suffixed Windows names", () => {
    const voices = [
      voice("Microsoft Zira - English (United States)", "en-US"),
      voice("Microsoft David Desktop - English (United States)", "en_US"),
    ];
    expect(resolveVoice(voices, "american-en-female")?.name).toContain("Zira");
    expect(resolveVoice(voices, "american-en-male")?.name).toContain("David");
  });

  it("resolves Apple en-US voices", () => {
    const voices = [voice("Samantha", "en-US"), voice("Alex", "en-US")];
    expect(resolveVoice(voices, "american-en-female")?.name).toBe("Samantha");
    expect(resolveVoice(voices, "american-en-male")?.name).toBe("Alex");
  });

  it("rejects unknown names instead of guessing gender", () => {
    const voices = [
      voice("Google US English", "en-US"),
      voice("English (United States)", "en-US"),
      voice("Some Female Voice", "en-US"),
    ];
    expect(resolveVoice(voices, "american-en-female")).toBeNull();
    expect(resolveVoice(voices, "american-en-male")).toBeNull();
  });

  it("rejects non-American locales even for known names", () => {
    const voices = [voice("Samantha", "en-GB"), voice("Microsoft David", "en-GB")];
    expect(resolveVoice(voices, "american-en-female")).toBeNull();
    expect(resolveVoice(voices, "american-en-male")).toBeNull();
  });

  it("never maps both profiles to the same voice", () => {
    const voices = [voice("Microsoft Aria Online (Natural) - English (United States)", "en-US")];
    const availability = profileAvailability(voices);
    const female = availability.find((p) => p.profile === "american-en-female")!;
    const male = availability.find((p) => p.profile === "american-en-male")!;
    expect(female.available).toBe(true);
    expect(male.available).toBe(false);
    expect(male.voiceName).toBeNull();
  });
});
