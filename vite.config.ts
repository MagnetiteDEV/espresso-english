import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/** Inject the hashed asset list + a content version into dist/sw.js. */
function precache(): Plugin {
  let out = "dist";
  let files: string[] = [];
  return {
    name: "precache",
    apply: "build",
    configResolved(c) { out = c.build.outDir; },
    generateBundle(_, bundle) {
      files = Object.keys(bundle).filter((f) => f !== "index.html").map((f) => `./${f}`);
    },
    closeBundle() {
      const path = resolve(out, "sw.js");
      const version = createHash("md5").update(files.join()).digest("hex").slice(0, 8);
      writeFileSync(path, readFileSync(path, "utf8")
        .replace("__VERSION__", version)
        .replace("__ASSETS__", JSON.stringify(files)));
    },
  };
}

export default defineConfig({
  plugins: [react(), precache()],
  base: "/espresso-english/",
  test: { environment: "node" },
});
