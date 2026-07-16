import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import initSqlJs from "sql.js";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the finished game shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>NULL TRACE/);
  assert.match(html, /Pin down the silent minute/);
  assert.match(html, /SQL query editor/);
  assert.match(html, /EVIDENCE LEDGER/);
  assert.match(html, /How to play/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);

  await Promise.all([
    access(new URL("../public/sql-wasm.wasm", import.meta.url)),
    access(new URL("../public/og.png", import.meta.url)),
  ]);
});

test("the intended SQL path recovers all five evidence fragments", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const seed = source.match(/const DATABASE_SQL = `([\s\S]*?)`;/)?.[1];
  assert.ok(seed, "The embedded mystery database seed should exist.");

  const SQL = await initSqlJs();
  const database = new SQL.Database();
  database.run(seed);

  const leads = [
    {
      query: "SELECT event_time, event_type FROM system_events WHERE event_type LIKE 'blackout_%' ORDER BY event_time;",
      evidence: ["blackout_start", "blackout_end"],
    },
    {
      query: "SELECT c.name, a.door, a.action, a.event_time FROM access_logs a JOIN crew c ON c.id = a.badge_owner_id WHERE a.door = 'Vault 7' AND a.event_time BETWEEN '2149-11-03 02:17:00' AND '2149-11-03 02:18:00';",
      evidence: ["Ilya Quell", "Vault 7"],
    },
    {
      query: "SELECT c.name, w.table_name, w.placed_at, w.biometric_verified FROM wagers w JOIN crew c ON c.id = w.player_id WHERE w.placed_at BETWEEN '2149-11-03 02:17:00' AND '2149-11-03 02:18:00' AND c.name = 'Ilya Quell';",
      evidence: ["Ilya Quell", "Nebula Wheel"],
    },
    {
      query: "SELECT actor.name AS actor, owner.name AS copied_badge, b.event_type, b.terminal FROM badge_events b JOIN crew actor ON actor.id = b.actor_id JOIN crew owner ON owner.id = b.badge_owner_id WHERE b.event_type = 'template_export';",
      evidence: ["Mara Voss", "Ilya Quell", "template_export"],
    },
    {
      query: "SELECT c.name, s.locker, s.destination, a.asset_name, s.mass_kg FROM cargo_scans s JOIN asset_manifest a ON a.mass_kg = s.mass_kg JOIN crew c ON c.id = s.owner_id WHERE a.asset_name = 'Mnemosyne Core';",
      evidence: ["Mara Voss", "B-19", "Mnemosyne Core"],
    },
  ];

  for (const lead of leads) {
    const result = JSON.stringify(database.exec(lead.query));
    for (const fragment of lead.evidence) {
      assert.match(result, new RegExp(fragment, "i"));
    }
  }

  database.close();
});
