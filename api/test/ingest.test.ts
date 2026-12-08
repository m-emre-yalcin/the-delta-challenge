import assert from "node:assert/strict";
import { test } from "node:test";
process.env.DB_PATH = ":memory:";
const { cleanName, normUrl } = await import("../src/ingest.js");

test("normUrl merges scheme/www/case/trailing-slash variants", () => {
  assert.equal(normUrl("https://www.linkedin.com/in/Bob-Builder/"), "linkedin.com/in/bob-builder");
  assert.equal(normUrl("http://linkedin.com/in/bob-builder"), "linkedin.com/in/bob-builder");
});

test("cleanName strips emoji, titles, suffixes and ALL-CAPS", () => {
  assert.equal(cleanName("Kai Dixit 🌱"), "Kai Dixit");
  assert.equal(cleanName("DUSTIN Oliver"), "Dustin Oliver");
  assert.equal(cleanName("Dr. Oliwier Flaga"), "Oliwier Flaga");
  assert.equal(cleanName("Nicole Kroczak, MBA"), "Nicole Kroczak");
});
