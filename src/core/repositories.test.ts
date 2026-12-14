import "fake-indexeddb/auto";
import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { EspressoDb } from "./db";
import { countWords, createRepositories, draftStatusFor } from "./repositories";

describe("countWords / draftStatusFor", () => {
  it("counts words and ignores extra whitespace", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  hello   brave new world ")).toBe(4);
  });
  it("an empty text can never be completed", () => {
    expect(draftStatusFor("  ", "completed")).toBe("draft");
    expect(draftStatusFor("Hello.", "completed")).toBe("completed");
  });
});

describe("repositories (Dexie on fake-indexeddb)", () => {
  it("persists drafts and card state", async () => {
    const database = new EspressoDb(`test-${Date.now()}`);
    const repo = createRepositories(database);

    await repo.saveDraft("w-about-me", "My name is Sara.", "draft");
    expect((await repo.getDraft("w-about-me"))?.text).toBe("My name is Sara.");
    await repo.saveDraft("w-about-me", "My name is Sara. I live in Rome.", "completed");
    expect((await repo.getDraft("w-about-me"))?.status).toBe("completed");

    await repo.setVocabStatus("v-morning", "learned");
    await repo.setVocabStatus("v-busy", "saved");
    await repo.setVocabStatus("v-busy", null);
    expect(await repo.vocabStates()).toHaveLength(1);

    await repo.setGrammarRead("g-be", true);
    expect((await repo.grammarStates())[0]?.read).toBe(true);

    await database.delete();
  });

  it("keeps vocabulary and grammar attempt histories separate", async () => {
    const database = new EspressoDb(`test-sep-${Date.now()}`);
    const repo = createRepositories(database);

    await repo.addVocabularyAttempt({ score: 6, total: 8, wrongSourceIds: ["v-busy"], createdAt: 2, durationMs: 30000 });
    await repo.addGrammarAttempt({ score: 7, total: 10, wrongSourceIds: ["g-be"], createdAt: 1 });

    const vocab = await repo.vocabularyAttempts();
    const grammar = await repo.grammarAttempts();
    expect(vocab).toHaveLength(1);
    expect(vocab[0]?.wrongSourceIds).toEqual(["v-busy"]);
    expect(grammar).toHaveLength(1);
    expect(grammar[0]?.wrongSourceIds).toEqual(["g-be"]);

    await database.delete();
  });

  it("persists audio preferences with validation and restores them", async () => {
    const database = new EspressoDb(`test-audio-${Date.now()}`);
    const repo = createRepositories(database);

    // Defaults before anything is saved.
    expect(await repo.getAudioPreferences())
      .toEqual({ voiceProfile: "american-en-female", rate: 1, locale: "en-US" });

    await repo.saveAudioPreferences({ voiceProfile: "american-en-male", rate: 0.85, locale: "en-US" });
    expect(await repo.getAudioPreferences())
      .toEqual({ voiceProfile: "american-en-male", rate: 0.85, locale: "en-US" });

    // Out-of-range rate is clamped on save.
    await repo.saveAudioPreferences({ voiceProfile: "american-en-female", rate: 9, locale: "en-US" });
    expect((await repo.getAudioPreferences()).rate).toBeCloseTo(1.3);

    await database.delete();
  });

  it("migrates v1 merged attempts into separate v2 tables by kind", async () => {
    const name = `test-migrate-${Date.now()}`;
    // Recreate the exact v1 schema and seed merged attempts.
    const v1 = new Dexie(name);
    v1.version(1).stores({
      vocabState: "id, status, updatedAt",
      grammarState: "id, read, updatedAt",
      attempts: "++id, kind, createdAt",
      drafts: "taskId, status, updatedAt",
    });
    await v1.open();
    await v1.table("attempts").bulkAdd([
      { kind: "vocabulary", score: 5, total: 8, wrongSourceIds: ["v-near"], createdAt: 10 },
      { kind: "grammar", score: 9, total: 10, wrongSourceIds: [], createdAt: 20 },
      { kind: "vocabulary", score: 8, total: 8, wrongSourceIds: [], createdAt: 30 },
    ]);
    await v1.table("drafts").put({ taskId: "w-about-me", text: "Hi.", status: "draft", updatedAt: 1 });
    v1.close();

    const database = new EspressoDb(name);
    const repo = createRepositories(database);
    const vocab = await repo.vocabularyAttempts();
    const grammar = await repo.grammarAttempts();
    expect(vocab.map((a) => a.score)).toEqual([8, 5]); // newest first
    expect(grammar).toHaveLength(1);
    expect(grammar[0]?.score).toBe(9);
    expect((await repo.getDraft("w-about-me"))?.text).toBe("Hi.");
    // Legacy merged table is gone.
    expect(database.tables.map((t) => t.name)).not.toContain("attempts");
    expect(database.tables.map((t) => t.name)).toContain("userPreferences");

    await database.delete();
  });
});
