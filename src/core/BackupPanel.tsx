import { useState } from "react";
import { db } from "./db";

/**
 * Export/import all local progress (vocab/grammar state, quiz attempts,
 * writing drafts, audio preferences) as JSON text — e.g. to move from the
 * PWA to the APK. Import only writes tables present in the backup and
 * validates the shape first; other tables are never wiped.
 */
export function BackupPanel() {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");

  async function exportData() {
    const data: Record<string, unknown[]> = {};
    for (const t of db.tables) data[t.name] = await t.toArray();
    const json = JSON.stringify(data);
    setText(json);
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(json).then(
        () => setMsg("Backup copied to the clipboard."),
        () => setMsg("Copy the backup text below."),
      );
    } else {
      setMsg("Copy the backup text below.");
    }
  }

  async function importData() {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      setMsg("Invalid backup: not valid JSON.");
      return;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      setMsg("Invalid backup: expected an object of tables.");
      return;
    }
    const record = data as Record<string, unknown>;
    const known = new Set(db.tables.map((t) => t.name));
    const present = Object.keys(record).filter((k) => known.has(k));
    if (present.length === 0) {
      setMsg("Invalid backup: no known tables found.");
      return;
    }
    for (const name of present) {
      const rows = record[name];
      if (!Array.isArray(rows) || rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))) {
        setMsg(`Invalid backup: table "${name}" is not a list of records.`);
        return;
      }
    }
    try {
      await db.transaction("rw", db.tables, async () => {
        for (const t of db.tables) {
          if (present.includes(t.name)) await t.bulkPut(record[t.name] as never[]);
        }
      });
      setMsg(`Restored ${present.length} table${present.length === 1 ? "" : "s"}. Reload the app to see everything.`);
    } catch {
      setMsg("Restore failed; your existing data was left as it was.");
    }
  }

  return (
    <section className="card" style={{ marginTop: 14 }}>
      <h3>Backup</h3>
      <p className="muted">
        Export your progress, drafts and settings as text, then import it in the
        other version of the app (for example from the PWA into the APK).
      </p>
      <textarea className="editor" aria-label="Backup data" value={text}
        onChange={(e) => setText(e.target.value)} />
      <div className="card-actions">
        <button className="btn" onClick={() => void exportData()}>Export</button>
        <button className="btn" disabled={!text.trim()} onClick={() => void importData()}>Import</button>
      </div>
      <p role="status">{msg}</p>
    </section>
  );
}
