import Dexie, { type Table } from "dexie";
import type {
  GrammarState,
  LegacyQuizAttempt,
  QuizAttemptRecord,
  UserPreferences,
  VocabState,
  WritingDraft,
} from "./types";

/**
 * Schema history:
 *  v1 — vocabState, grammarState, attempts (merged, with `kind`), drafts
 *  v2 — attempts split into vocabularyQuizAttempts / grammarQuizAttempts
 *       (migrated by kind, legacy table dropped), userPreferences added
 *       for audio settings. Content itself still lives in the structured
 *       fixture data file; content tables are deferred to the import stage.
 */
export class EspressoDb extends Dexie {
  vocabState!: Table<VocabState, string>;
  grammarState!: Table<GrammarState, string>;
  vocabularyQuizAttempts!: Table<QuizAttemptRecord, number>;
  grammarQuizAttempts!: Table<QuizAttemptRecord, number>;
  drafts!: Table<WritingDraft, string>;
  userPreferences!: Table<UserPreferences, string>;

  constructor(name = "espresso-english") {
    super(name);
    this.version(1).stores({
      vocabState: "id, status, updatedAt",
      grammarState: "id, read, updatedAt",
      attempts: "++id, kind, createdAt",
      drafts: "taskId, status, updatedAt",
    });
    this.version(2)
      .stores({
        vocabState: "id, status, updatedAt",
        grammarState: "id, read, updatedAt",
        attempts: null,
        vocabularyQuizAttempts: "++id, createdAt",
        grammarQuizAttempts: "++id, createdAt",
        drafts: "taskId, status, updatedAt",
        userPreferences: "id, updatedAt",
      })
      .upgrade(async (tx) => {
        const legacy = (await tx.table("attempts").toArray()) as LegacyQuizAttempt[];
        for (const row of legacy) {
          const { kind, ...record } = row;
          const target = kind === "grammar"
            ? tx.table("grammarQuizAttempts")
            : tx.table("vocabularyQuizAttempts");
          await target.add(record);
        }
      });
  }
}

export const db = new EspressoDb();
