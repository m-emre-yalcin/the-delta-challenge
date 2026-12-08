// CRUD API tests against an in-memory DB and a tiny synthetic fixture folder.
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";

process.env.DB_PATH = ":memory:";
process.env.DATA_DIR = new URL("./fixtures/data", import.meta.url).pathname;
const { app } = await import("../src/server.js");

let base = "";
let server: ReturnType<typeof app.listen>;
before(() => new Promise<void>((ok) => { server = app.listen(0, () => { base = `http://localhost:${(server.address() as AddressInfo).port}/api`; ok(); }); }));
after(() => server.close());

const call = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(base + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
};
const health = async () => (await call("GET", "/health")).body;

let alice = 0;

test("POST /members creates a member", async () => {
  const r = await call("POST", "/members", { name: "Alice Test", location: "Berlin" });
  assert.equal(r.status, 201);
  assert.equal(r.body.name, "Alice Test");
  alice = r.body.id;
});

test("POST /members rejects missing name", async () => {
  assert.equal((await call("POST", "/members", {})).status, 400);
});

test("GET /members lists members and GET /members/:id returns one", async () => {
  const list = await call("GET", "/members");
  assert.deepEqual(list.body.map((m: { id: number }) => m.id), [alice]);
  const one = await call("GET", `/members/${alice}`);
  assert.equal(one.status, 200);
  assert.deepEqual(one.body.connectors, []);
  assert.equal((await call("GET", "/members/9999")).status, 404);
  assert.equal((await call("GET", "/members/abc")).status, 400);
});

test("PATCH /members/:id updates fields, rejects empty and unknown", async () => {
  const r = await call("PATCH", `/members/${alice}`, { headline: "Founder" });
  assert.equal(r.body.headline, "Founder");
  assert.equal((await call("PATCH", `/members/${alice}`, {})).status, 400);
  assert.equal((await call("PATCH", "/members/9999", { headline: "x" })).status, 404);
});

test("POST /members/:id/connectors imports folder: dedupes, skips deleted accounts, enriches, matches Google contacts", async () => {
  const r = await call("POST", `/members/${alice}/connectors`, { folder: "alice_export" });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body.map((c: { kind: string }) => c.kind).sort(), ["google", "linkedin"]);
  // alice + bob + carol (linkedin, carol also matched in google) + dan (google only); duplicate row and "LinkedIn Member" dropped
  assert.equal((await health()).people, 4);

  const people = await call("GET", `/members/${alice}`);
  const li = people.body.connectors.find((c: { kind: string }) => c.kind === "linkedin");
  assert.equal(li.edges, 2);
});

test("GET /people/:id returns enriched role, cleaned name and routes", async () => {
  const bob = (await call("GET", "/people/2")).body;
  assert.equal(bob.name, "Bob Builder");
  assert.equal(bob.company, "NewCo"); // enrichment overrides stale Connections snapshot
  assert.equal(bob.experience.length, 2);
  assert.equal(bob.routes[0].member_id, alice);
  assert.equal(bob.routes[0].messages, 2);
  assert.equal(bob.routes[0].warm, 1);

  const carol = (await call("GET", "/people/3")).body;
  assert.equal(carol.name, "Carol Jones");
  assert.equal(carol.routes[0].offline_tie, 3); // "Close friend" note -> strongest tier
  assert.ok(carol.routes[0].strength > bob.routes[0].strength);
  assert.equal((await call("GET", "/people/9999")).status, 404);
});

test("POST /members/:id/connectors rejects path traversal and unknown member", async () => {
  assert.equal((await call("POST", `/members/${alice}/connectors`, { folder: "../etc" })).status, 400);
  assert.equal((await call("POST", "/members/9999/connectors", { folder: "alice_export" })).status, 404);
});

test("DELETE /connectors/:id disconnects and prunes people only that connector knew", async () => {
  const google = (await call("GET", `/members/${alice}`)).body.connectors.find((c: { kind: string }) => c.kind === "google");
  assert.equal((await call("DELETE", `/connectors/${google.id}`)).status, 204);
  assert.equal((await health()).people, 3); // dan gone, carol stays (still a LinkedIn contact)
  assert.equal((await call("DELETE", `/connectors/${google.id}`)).status, 404);
});

test("DELETE /members/:id erases member and their exclusive contacts", async () => {
  assert.equal((await call("DELETE", `/members/${alice}`)).status, 204);
  assert.equal((await call("GET", `/members/${alice}`)).status, 404);
  const h = await health();
  assert.equal(h.people, 0);
  assert.equal(h.edges, 0);
});
