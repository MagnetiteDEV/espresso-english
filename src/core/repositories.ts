import {
  normalizeSpeechPreferences,
  type SpeechPreferences,
} from "./audio";
import { db, type EspressoDb } from "./db";
import type { DraftStatus, QuizAttemptRecord, VocabStatus } from "./types";

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function draftStatusFor(text: string, requested: DraftStatus): DraftStatus {
  return text.trim() ? requested : "draft";
}

export function createRepositories(database: EspressoDb = db) {
  return {
    async vocabStates() { return database.vocabState.toArray(); },
    async setVocabStatus(id: string, status: VocabStatus | null) {
      if (status === null) await database.vocabState.delete(id);
      else await database.vocabState.put({ id, status, updatedAt: Date.now() });
    },
    async grammarStates() { return database.grammarState.toArray(); },
    async setGrammarRead(id: string, read: boolean) {
      await database.grammarState.put({ id, read, updatedAt: Date.now() });
    },
    // Quiz histories are deliberately separate: no merged attempts API.
    async addVocabularyAttempt(attempt: Omit<QuizAttemptRecord, "id">) {
      return database.vocabularyQuizAttempts.add(attempt);
    },
    async vocabularyAttempts() {
      return database.vocabularyQuizAttempts.orderBy("createdAt").reverse().toArray();
    },
    async addGrammarAttempt(attempt: Omit<QuizAttemptRecord, "id">) {
      return database.grammarQuizAttempts.add(attempt);
    },
    async grammarAttempts() {
      return database.grammarQuizAttempts.orderBy("createdAt").reverse().toArray();
    },
    async getDraft(taskId: string) { return database.drafts.get(taskId); },
    async drafts() { return database.drafts.toArray(); },
    async saveDraft(taskId: string, text: string, status: DraftStatus) {
      const draft = { taskId, text, status: draftStatusFor(text, status), updatedAt: Date.now() };
      await database.drafts.put(draft);
      return draft;
    },
    async getAudioPreferences(): Promise<SpeechPreferences> {
      const row = await database.userPreferences.get("audio");
      return normalizeSpeechPreferences(row);
    },
    async saveAudioPreferences(preferences: SpeechPreferences): Promise<SpeechPreferences> {
      const normalized = normalizeSpeechPreferences(preferences);
      await database.userPreferences.put({
        id: "audio",
        voiceProfile: normalized.voiceProfile,
        rate: normalized.rate,
        locale: "en-US",
        updatedAt: Date.now(),
      });
      return normalized;
    },
  };
}

export const repo = createRepositories();
