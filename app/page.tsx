"use client";

import initSqlJs, { type Database } from "sql.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type CellValue = string | number | null | Uint8Array;

type QueryResult = {
  columns: string[];
  values: CellValue[][];
};

type Objective = {
  number: string;
  title: string;
  skill: string;
  brief: string;
  starter: string;
  hints: string[];
  evidence: string;
  check: (text: string) => boolean;
};

const DATABASE_SQL = `
CREATE TABLE crew (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  clearance INTEGER NOT NULL,
  cabin TEXT NOT NULL
);

CREATE TABLE system_events (
  id INTEGER PRIMARY KEY,
  event_time TEXT NOT NULL,
  event_type TEXT NOT NULL,
  subsystem TEXT NOT NULL,
  detail TEXT NOT NULL
);

CREATE TABLE access_logs (
  id INTEGER PRIMARY KEY,
  badge_owner_id INTEGER NOT NULL,
  door TEXT NOT NULL,
  action TEXT NOT NULL,
  event_time TEXT NOT NULL,
  verification TEXT NOT NULL,
  FOREIGN KEY (badge_owner_id) REFERENCES crew(id)
);

CREATE TABLE wagers (
  id INTEGER PRIMARY KEY,
  player_id INTEGER NOT NULL,
  table_name TEXT NOT NULL,
  placed_at TEXT NOT NULL,
  credits INTEGER NOT NULL,
  biometric_verified INTEGER NOT NULL,
  FOREIGN KEY (player_id) REFERENCES crew(id)
);

CREATE TABLE badge_events (
  id INTEGER PRIMARY KEY,
  event_time TEXT NOT NULL,
  actor_id INTEGER NOT NULL,
  badge_owner_id INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  terminal TEXT NOT NULL,
  FOREIGN KEY (actor_id) REFERENCES crew(id),
  FOREIGN KEY (badge_owner_id) REFERENCES crew(id)
);

CREATE TABLE asset_manifest (
  asset_id TEXT PRIMARY KEY,
  asset_name TEXT NOT NULL,
  storage TEXT NOT NULL,
  mass_kg REAL NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE cargo_scans (
  id INTEGER PRIMARY KEY,
  scanned_at TEXT NOT NULL,
  locker TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  mass_kg REAL NOT NULL,
  destination TEXT NOT NULL,
  FOREIGN KEY (owner_id) REFERENCES crew(id)
);

CREATE TABLE comms (
  id INTEGER PRIMARY KEY,
  sent_at TEXT NOT NULL,
  sender_id INTEGER NOT NULL,
  recipient_alias TEXT NOT NULL,
  channel TEXT NOT NULL,
  message_fragment TEXT NOT NULL,
  deleted INTEGER NOT NULL,
  FOREIGN KEY (sender_id) REFERENCES crew(id)
);

INSERT INTO crew VALUES
  (101, 'Ilya Quell', 'Security chief', 5, 'C-12'),
  (102, 'Mara Voss', 'Signal engineer', 4, 'E-07'),
  (103, 'Ren Aoki', 'Croupier', 2, 'D-31'),
  (104, 'Sol Vey', 'Archive curator', 5, 'A-02'),
  (105, 'Tamsin Rook', 'Guest liaison', 3, 'F-18'),
  (106, 'Oren Pike', 'Maintenance tech', 4, 'G-09'),
  (107, 'Juno Hale', 'Pit boss', 3, 'B-14'),
  (108, 'Cass Vale', 'Resident performer', 1, 'H-22');

INSERT INTO system_events VALUES
  (1, '2149-11-03 02:03:19', 'checksum_ok', 'vault_7', 'Mnemosyne Core sealed; mass 4.8kg'),
  (2, '2149-11-03 02:12:44', 'diagnostic', 'camera_grid', 'Scheduled sweep completed'),
  (3, '2149-11-03 02:17:00', 'blackout_start', 'camera_grid', 'All optical channels lost'),
  (4, '2149-11-03 02:17:02', 'failover_blocked', 'camera_grid', 'Manual routing key rejected'),
  (5, '2149-11-03 02:18:00', 'blackout_end', 'camera_grid', 'Optical channels restored'),
  (6, '2149-11-03 02:18:04', 'checksum_mismatch', 'vault_7', 'Mnemosyne Core absent'),
  (7, '2149-11-03 02:22:16', 'diagnostic', 'shuttle_bay', 'Cargo lattice recalibrated');

INSERT INTO access_logs VALUES
  (1, 104, 'Vault 7', 'exit', '2149-11-03 02:11:40', 'retina+badge'),
  (2, 106, 'Relay J-4', 'enter', '2149-11-03 02:13:05', 'badge'),
  (3, 102, 'Signal Lab', 'exit', '2149-11-03 02:16:21', 'badge'),
  (4, 101, 'Vault 7', 'unlock', '2149-11-03 02:17:11', 'badge_only'),
  (5, 101, 'Vault 7', 'enter', '2149-11-03 02:17:14', 'badge_only'),
  (6, 101, 'Vault 7', 'exit', '2149-11-03 02:17:44', 'badge_only'),
  (7, 105, 'Promenade East', 'enter', '2149-11-03 02:17:51', 'badge'),
  (8, 102, 'Cargo Spine', 'enter', '2149-11-03 02:18:17', 'badge'),
  (9, 106, 'Relay J-4', 'exit', '2149-11-03 02:20:08', 'badge');

INSERT INTO wagers VALUES
  (1, 108, 'Comet Crown', '2149-11-03 02:15:41', 120, 1),
  (2, 101, 'Nebula Wheel', '2149-11-03 02:16:58', 80, 1),
  (3, 107, 'Comet Crown', '2149-11-03 02:17:09', 200, 1),
  (4, 101, 'Nebula Wheel', '2149-11-03 02:17:29', 160, 1),
  (5, 103, 'House Ledger', '2149-11-03 02:17:36', 0, 1),
  (6, 101, 'Nebula Wheel', '2149-11-03 02:18:03', 320, 1),
  (7, 105, 'Orbit Dice', '2149-11-03 02:18:48', 40, 1);

INSERT INTO badge_events VALUES
  (1, '2149-11-03 01:42:12', 106, 106, 'integrity_check', 'Relay J-4'),
  (2, '2149-11-03 01:58:54', 104, 104, 'clearance_refresh', 'Archive Desk'),
  (3, '2149-11-03 02:08:33', 102, 101, 'template_export', 'Relay J-4'),
  (4, '2149-11-03 02:09:01', 102, 102, 'audit_purge', 'Relay J-4'),
  (5, '2149-11-03 02:12:10', 101, 101, 'integrity_check', 'Security Hub'),
  (6, '2149-11-03 02:26:42', 106, 102, 'badge_suspend', 'Security Hub');

INSERT INTO asset_manifest VALUES
  ('ARC-001', 'Mnemosyne Core', 'Vault 7', 4.8, 'missing'),
  ('ART-114', 'Lunar Glass Triptych', 'Gallery', 11.2, 'display'),
  ('CHP-088', 'Reserve Credit Stack', 'Cashier Cage', 7.1, 'sealed'),
  ('BIO-441', 'Orchid Genome Case', 'Cold Store', 2.6, 'transit'),
  ('NAV-009', 'Antique Star Compass', 'Suite 1', 1.4, 'display');

INSERT INTO cargo_scans VALUES
  (1, '2149-11-03 01:49:18', 'A-03', 104, 2.6, 'Cold Store'),
  (2, '2149-11-03 02:01:07', 'C-11', 105, 1.4, 'Suite 1'),
  (3, '2149-11-03 02:18:52', 'G-02', 106, 6.3, 'Machine Deck'),
  (4, '2149-11-03 02:22:11', 'B-19', 102, 4.8, 'Shuttle Bay E'),
  (5, '2149-11-03 02:25:43', 'D-07', 108, 9.6, 'Theater Hold');

INSERT INTO comms VALUES
  (1, '2149-11-03 01:37:22', 105, 'HOUSE DESK', 'service', 'Suite transfer confirmed', 0),
  (2, '2149-11-03 01:52:04', 102, 'GLASS FINCH', 'ghost', 'The house will blink for one silent minute', 1),
  (3, '2149-11-03 02:09:18', 102, 'GLASS FINCH', 'ghost', 'Quell''s shadow opens every door', 1),
  (4, '2149-11-03 02:14:46', 106, 'MAINT OPS', 'service', 'Relay J-4 diagnostics still running', 0),
  (5, '2149-11-03 02:19:32', 102, 'GLASS FINCH', 'ghost', 'Locker B-19. Lift at 03:00', 1),
  (6, '2149-11-03 02:24:11', 104, 'SECURITY', 'priority', 'The core is gone', 0);
`;

const TABLES = [
  { name: "crew", count: 8, columns: ["id", "name", "role", "clearance", "cabin"] },
  { name: "system_events", count: 7, columns: ["id", "event_time", "event_type", "subsystem", "detail"] },
  { name: "access_logs", count: 9, columns: ["id", "badge_owner_id", "door", "action", "event_time", "verification"] },
  { name: "wagers", count: 7, columns: ["id", "player_id", "table_name", "placed_at", "credits", "biometric_verified"] },
  { name: "badge_events", count: 6, columns: ["id", "event_time", "actor_id", "badge_owner_id", "event_type", "terminal"] },
  { name: "asset_manifest", count: 5, columns: ["asset_id", "asset_name", "storage", "mass_kg", "status"] },
  { name: "cargo_scans", count: 5, columns: ["id", "scanned_at", "locker", "owner_id", "mass_kg", "destination"] },
  { name: "comms", count: 6, columns: ["id", "sent_at", "sender_id", "recipient_alias", "channel", "message_fragment", "deleted"] },
];

const OBJECTIVES: Objective[] = [
  {
    number: "01",
    title: "Pin down the silent minute",
    skill: "FILTER + SORT",
    brief: "Security omitted the exact outage window. Query system_events to find when the blackout started and ended, in chronological order.",
    starter: "SELECT *\nFROM system_events\nLIMIT 20;",
    hints: [
      "The event_type values you need both begin with blackout_.",
      "Use WHERE event_type LIKE 'blackout_%' and sort by event_time.",
      "SELECT event_time, event_type FROM system_events WHERE event_type LIKE 'blackout_%' ORDER BY event_time;",
    ],
    evidence: "The camera grid went dark from 02:17:00 to 02:18:00—exactly sixty seconds.",
    check: (text) => text.includes("BLACKOUT_START") && text.includes("BLACKOUT_END"),
  },
  {
    number: "02",
    title: "Name the impossible visitor",
    skill: "INNER JOIN",
    brief: "Find every Vault 7 access during the silent minute. The log stores only badge_owner_id, so join crew to reveal the badge owner's name.",
    starter: "SELECT *\nFROM access_logs\nLIMIT 20;",
    hints: [
      "crew.id corresponds to access_logs.badge_owner_id.",
      "Join crew ON crew.id = access_logs.badge_owner_id, then filter by door and event_time.",
      "SELECT c.name, a.door, a.action, a.event_time FROM access_logs a JOIN crew c ON c.id = a.badge_owner_id WHERE a.door = 'Vault 7' AND a.event_time BETWEEN '2149-11-03 02:17:00' AND '2149-11-03 02:18:00';",
    ],
    evidence: "Ilya Quell's badge unlocked Vault 7 eleven seconds into the blackout.",
    check: (text) => text.includes("ILYA QUELL") && text.includes("VAULT 7"),
  },
  {
    number: "03",
    title: "Break Quell's alibi",
    skill: "JOIN + RANGE",
    brief: "Quell claims he never left the casino floor. Check wagers for biometric activity during the silent minute and identify the player.",
    starter: "SELECT *\nFROM wagers\nLIMIT 20;",
    hints: [
      "wagers.player_id maps to crew.id.",
      "Filter placed_at to the blackout window and biometric_verified = 1.",
      "SELECT c.name, w.table_name, w.placed_at, w.biometric_verified FROM wagers w JOIN crew c ON c.id = w.player_id WHERE w.placed_at BETWEEN '2149-11-03 02:17:00' AND '2149-11-03 02:18:00' AND c.name = 'Ilya Quell';",
    ],
    evidence: "Quell placed a biometric-verified wager at the Nebula Wheel while his badge was inside Vault 7.",
    check: (text) => text.includes("ILYA QUELL") && text.includes("NEBULA WHEEL") && text.includes("1"),
  },
  {
    number: "04",
    title: "Find who forged the shadow",
    skill: "DOUBLE JOIN",
    brief: "Quell's badge was cloned. Find template_export activity, joining crew once for the actor and again for the badge owner.",
    starter: "SELECT *\nFROM badge_events\nLIMIT 20;",
    hints: [
      "Alias crew twice: one alias for actor_id, another for badge_owner_id.",
      "Filter badge_events.event_type to template_export.",
      "SELECT actor.name AS actor, owner.name AS copied_badge, b.event_type, b.terminal FROM badge_events b JOIN crew actor ON actor.id = b.actor_id JOIN crew owner ON owner.id = b.badge_owner_id WHERE b.event_type = 'template_export';",
    ],
    evidence: "Mara Voss exported Quell's badge template from Relay J-4 eight minutes before the theft.",
    check: (text) => text.includes("MARA VOSS") && text.includes("ILYA QUELL") && text.includes("TEMPLATE_EXPORT"),
  },
  {
    number: "05",
    title: "Weigh the escape route",
    skill: "MULTI-TABLE MATCH",
    brief: "The Mnemosyne Core weighs 4.8kg. Match cargo scans to the asset manifest by mass, then join crew to identify the locker owner.",
    starter: "SELECT *\nFROM cargo_scans\nLIMIT 20;",
    hints: [
      "cargo_scans.mass_kg can be matched to asset_manifest.mass_kg.",
      "After matching mass, join cargo_scans.owner_id to crew.id and filter for the missing asset.",
      "SELECT c.name, s.locker, s.destination, a.asset_name, s.mass_kg FROM cargo_scans s JOIN asset_manifest a ON a.mass_kg = s.mass_kg JOIN crew c ON c.id = s.owner_id WHERE a.asset_name = 'Mnemosyne Core';",
    ],
    evidence: "Voss's locker B-19 gained exactly 4.8kg, then routed toward Shuttle Bay E.",
    check: (text) => text.includes("MARA VOSS") && text.includes("MNEMOSYNE CORE") && text.includes("B-19"),
  },
];

const SUSPECTS = ["Ilya Quell", "Mara Voss", "Sol Vey", "Oren Pike", "Tamsin Rook"];

function displayCell(value: CellValue) {
  if (value === null) return "NULL";
  if (value instanceof Uint8Array) return `[BLOB ${value.length}]`;
  return String(value);
}

export default function Home() {
  const dbRef = useRef<Database | null>(null);
  const guideButtonRef = useRef<HTMLButtonElement | null>(null);
  const guideDialogRef = useRef<HTMLElement | null>(null);
  const [dbReady, setDbReady] = useState(false);
  const [activeTable, setActiveTable] = useState("system_events");
  const [objectiveIndex, setObjectiveIndex] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [query, setQuery] = useState(OBJECTIVES[0].starter);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState("");
  const [runtime, setRuntime] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [solvedNow, setSolvedNow] = useState(false);
  const [hintCounts, setHintCounts] = useState<Record<number, number>>({});
  const [suspect, setSuspect] = useState("");
  const [verdict, setVerdict] = useState<"" | "wrong" | "correct">("");
  const [schemaOpen, setSchemaOpen] = useState(true);
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  const objective = OBJECTIVES[Math.min(objectiveIndex, OBJECTIVES.length - 1)];
  const allLeadsSolved = completed.length === OBJECTIVES.length;
  const activeSchema = TABLES.find((table) => table.name === activeTable) ?? TABLES[0];

  useEffect(() => {
    let live = true;
    let database: Database | null = null;

    initSqlJs({ locateFile: () => "/sql-wasm.wasm" }).then((SQL) => {
      if (!live) return;
      database = new SQL.Database();
      database.run(DATABASE_SQL);
      dbRef.current = database;
      setDbReady(true);
    });

    return () => {
      live = false;
      database?.close();
      dbRef.current = null;
    };
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("null-trace-progress");
    if (!saved) return;
    try {
      const progress = JSON.parse(saved) as {
        objectiveIndex?: number;
        completed?: number[];
        hintCounts?: Record<number, number>;
      };
      const restoredIndex = Math.min(progress.objectiveIndex ?? 0, OBJECTIVES.length - 1);
      setObjectiveIndex(restoredIndex);
      setCompleted(progress.completed ?? []);
      setHintCounts(progress.hintCounts ?? {});
      setQuery(OBJECTIVES[restoredIndex].starter);
    } catch {
      window.localStorage.removeItem("null-trace-progress");
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      "null-trace-progress",
      JSON.stringify({ objectiveIndex, completed, hintCounts }),
    );
  }, [objectiveIndex, completed, hintCounts]);

  useEffect(() => {
    if (!instructionsOpen) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setInstructionsOpen(false);
        window.requestAnimationFrame(() => guideButtonRef.current?.focus());
        return;
      }

      if (event.key === "Tab") {
        const focusable = guideDialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable?.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === guideDialogRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    guideDialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [instructionsOpen]);

  const runQuery = useCallback(() => {
    if (!dbRef.current || running || !query.trim()) return;

    setRunning(true);
    setError("");
    setSolvedNow(false);
    const startedAt = performance.now();

    try {
      const stripped = query
        .replace(/^\s*(?:--[^\n]*\n\s*)*/g, "")
        .trim()
        .toUpperCase();
      const forbidden = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|VACUUM)\b/;
      if (!/^(SELECT|WITH|PRAGMA|EXPLAIN)\b/.test(stripped) || forbidden.test(stripped)) {
        throw new Error("Evidence mode is read-only. Use SELECT, WITH, PRAGMA, or EXPLAIN.");
      }

      const output = dbRef.current.exec(query);
      const last = output.at(-1);
      const nextResult: QueryResult = last
        ? { columns: last.columns, values: last.values.slice(0, 100) }
        : { columns: ["status"], values: [["Query returned no table."]] };
      setResult(nextResult);
      setRuntime(Math.max(1, Math.round(performance.now() - startedAt)));

      const resultText = JSON.stringify(nextResult).toUpperCase();
      if (!completed.includes(objectiveIndex) && objective.check(resultText)) {
        setCompleted((current) => [...current, objectiveIndex]);
        setSolvedNow(true);
      }
    } catch (queryError) {
      setResult(null);
      setRuntime(null);
      setError(queryError instanceof Error ? queryError.message : "The query could not be executed.");
    } finally {
      setRunning(false);
    }
  }, [completed, objective, objectiveIndex, query, running]);

  const openNextLead = () => {
    const nextIndex = Math.min(objectiveIndex + 1, OBJECTIVES.length - 1);
    setSolvedNow(false);
    setResult(null);
    setError("");
    setRuntime(null);
    if (objectiveIndex < OBJECTIVES.length - 1) {
      setObjectiveIndex(nextIndex);
      setQuery(OBJECTIVES[nextIndex].starter);
      setActiveTable(["system_events", "access_logs", "wagers", "badge_events", "cargo_scans"][nextIndex]);
    }
  };

  const revealHint = () => {
    setHintCounts((current) => ({
      ...current,
      [objectiveIndex]: Math.min((current[objectiveIndex] ?? 0) + 1, objective.hints.length),
    }));
  };

  const inspectTable = (name: string) => {
    setActiveTable(name);
    setQuery(`SELECT *\nFROM ${name}\nLIMIT 20;`);
    setResult(null);
    setError("");
  };

  const submitAccusation = () => {
    if (!suspect) return;
    setVerdict(suspect === "Mara Voss" ? "correct" : "wrong");
  };

  const resetCase = () => {
    setObjectiveIndex(0);
    setCompleted([]);
    setHintCounts({});
    setQuery(OBJECTIVES[0].starter);
    setResult(null);
    setError("");
    setRuntime(null);
    setSolvedNow(false);
    setSuspect("");
    setVerdict("");
    setActiveTable("system_events");
    window.localStorage.removeItem("null-trace-progress");
  };

  const closeInstructions = () => {
    setInstructionsOpen(false);
    window.requestAnimationFrame(() => guideButtonRef.current?.focus());
  };

  const progressPercent = useMemo(
    () => Math.round((completed.length / OBJECTIVES.length) * 100),
    [completed.length],
  );

  return (
    <main className="game-shell">
      <div className="ambient-ring ambient-ring-one" aria-hidden="true" />
      <div className="ambient-ring ambient-ring-two" aria-hidden="true" />

      <header className="topbar">
        <div className="brand-block">
          <span className="brand-mark" aria-hidden="true">N//T</span>
          <div>
            <p className="eyebrow">NADIR-9 FORENSIC SYSTEM</p>
            <h1>NULL TRACE</h1>
          </div>
        </div>
        <div className="topbar-tools">
          <button
            className="how-to-button"
            type="button"
            ref={guideButtonRef}
            onClick={() => setInstructionsOpen(true)}
            aria-haspopup="dialog"
          >
            <span aria-hidden="true">?</span>
            How to play
          </button>
          <div className="case-meta">
            <div>
              <span>CASE</span>
              <strong>NT-0217</strong>
            </div>
            <div>
              <span>INCIDENT</span>
              <strong>THE SILENT MINUTE</strong>
            </div>
            <div className="connection-state">
              <span className={dbReady ? "status-dot ready" : "status-dot"} />
              <strong>{dbReady ? "EVIDENCE ONLINE" : "CONNECTING"}</strong>
            </div>
          </div>
        </div>
      </header>

      <section className="investigation-grid">
        <aside className="case-panel" aria-label="Current objective">
          <div className="panel-kicker">
            <span>ACTIVE LEAD</span>
            <span>{objective.number} / 05</span>
          </div>

          <div className="objective-copy">
            <p className="skill-tag">{objective.skill}</p>
            <h2>{objective.title}</h2>
            <p>{objective.brief}</p>
          </div>

          <div className="incident-card">
            <span className="incident-time">02:17</span>
            <p>Sixty seconds of darkness. One impossible entry. Zero trustworthy witnesses.</p>
          </div>

          <div className="hint-stack">
            <div className="section-heading">
              <span>FIELD NOTES</span>
              <span>{hintCounts[objectiveIndex] ?? 0}/{objective.hints.length}</span>
            </div>
            {objective.hints.slice(0, hintCounts[objectiveIndex] ?? 0).map((hint, index) => (
              <div className="hint-note" key={hint}>
                <span>0{index + 1}</span>
                <p>{hint}</p>
              </div>
            ))}
            {(hintCounts[objectiveIndex] ?? 0) < objective.hints.length && (
              <button className="text-button" type="button" onClick={revealHint}>
                + Decrypt next hint
              </button>
            )}
          </div>

          <div className="case-progress" aria-label={`${progressPercent}% of evidence recovered`}>
            <div className="section-heading">
              <span>CASE INTEGRITY</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="progress-track"><span style={{ width: `${progressPercent}%` }} /></div>
          </div>
        </aside>

        <section className="workbench" aria-label="SQL investigation workbench">
          <div className="schema-strip">
            <button
              className="schema-toggle"
              type="button"
              onClick={() => setSchemaOpen((open) => !open)}
              aria-expanded={schemaOpen}
            >
              <span>DATABASE / NADIR9_FORENSICS</span>
              <span>{schemaOpen ? "HIDE SCHEMA" : "SHOW SCHEMA"}</span>
            </button>
            {schemaOpen && (
              <div className="schema-browser">
                <div className="table-list" role="list" aria-label="Database tables">
                  {TABLES.map((table) => (
                    <button
                      className={activeTable === table.name ? "table-chip active" : "table-chip"}
                      type="button"
                      key={table.name}
                      onClick={() => inspectTable(table.name)}
                    >
                      <span>{table.name}</span>
                      <small>{table.count}</small>
                    </button>
                  ))}
                </div>
                <div className="column-list">
                  <span className="column-table">{activeSchema.name}</span>
                  <span>{activeSchema.columns.join("  ·  ")}</span>
                </div>
              </div>
            )}
          </div>

          <div className="editor-panel">
            <div className="editor-toolbar">
              <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
              <span>query_untitled.sql</span>
              <span className="shortcut">CTRL + ENTER TO RUN</span>
            </div>
            <div className="editor-body">
              <div className="line-numbers" aria-hidden="true">1<br />2<br />3<br />4<br />5<br />6<br />7<br />8<br />9<br />10</div>
              <textarea
                aria-label="SQL query editor"
                spellCheck={false}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                    event.preventDefault();
                    runQuery();
                  }
                }}
              />
            </div>
            <div className="editor-actions">
              <span className="read-only">READ-ONLY EVIDENCE MODE</span>
              <button className="run-button" type="button" onClick={runQuery} disabled={!dbReady || running}>
                <span>{running ? "QUERYING" : "RUN QUERY"}</span>
                <b aria-hidden="true">⌘↵</b>
              </button>
            </div>
          </div>

          <div className="results-panel" aria-live="polite">
            <div className="results-toolbar">
              <div>
                <span>QUERY OUTPUT</span>
                {result && <strong>{result.values.length} ROW{result.values.length === 1 ? "" : "S"}</strong>}
              </div>
              <span>{runtime ? `${runtime} MS` : "AWAITING QUERY"}</span>
            </div>

            {error ? (
              <div className="error-state"><span>SQL ERROR</span><p>{error}</p></div>
            ) : result ? (
              <div className="result-scroll">
                <table>
                  <thead>
                    <tr>{result.columns.map((column) => <th key={column}>{column}</th>)}</tr>
                  </thead>
                  <tbody>
                    {result.values.map((row, rowIndex) => (
                      <tr key={`${rowIndex}-${row.join("-")}`}>
                        {row.map((cell, cellIndex) => <td key={`${cellIndex}-${displayCell(cell)}`}>{displayCell(cell)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <div className="scanline" aria-hidden="true" />
                <p>Write a query. Interrogate the evidence.</p>
                <span>Your results will appear here.</span>
              </div>
            )}
          </div>

          {solvedNow && (
            <div className="evidence-unlocked" role="status">
              <div>
                <span>EVIDENCE {objective.number} RECOVERED</span>
                <p>{objective.evidence}</p>
              </div>
              {objectiveIndex < OBJECTIVES.length - 1 ? (
                <button type="button" onClick={openNextLead}>Open next lead →</button>
              ) : (
                <button type="button" onClick={() => setSolvedNow(false)}>Review accusation →</button>
              )}
            </div>
          )}
        </section>

        <aside className="evidence-panel" aria-label="Evidence ledger">
          <div className="panel-kicker">
            <span>EVIDENCE LEDGER</span>
            <span>{String(completed.length).padStart(2, "0")} / 05</span>
          </div>

          <div className="evidence-list">
            {OBJECTIVES.map((item, index) => {
              const isComplete = completed.includes(index);
              return (
                <div className={isComplete ? "evidence-item complete" : "evidence-item"} key={item.title}>
                  <span className="evidence-index">{item.number}</span>
                  <div>
                    <strong>{isComplete ? item.title : "ENCRYPTED LEAD"}</strong>
                    <p>{isComplete ? item.evidence : "Run the right query to recover this fragment."}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={allLeadsSolved ? "accusation-card unlocked" : "accusation-card"}>
            <span className="accusation-label">FINAL PROTOCOL</span>
            <h3>Name the architect</h3>
            {allLeadsSolved ? (
              <>
                <label htmlFor="suspect">Primary suspect</label>
                <select id="suspect" value={suspect} onChange={(event) => { setSuspect(event.target.value); setVerdict(""); }}>
                  <option value="">Select from crew manifest</option>
                  {SUSPECTS.map((name) => <option key={name}>{name}</option>)}
                </select>
                <button type="button" onClick={submitAccusation} disabled={!suspect}>Submit accusation</button>
                {verdict === "wrong" && <p className="wrong-verdict">The evidence does not close around {suspect}. Recheck the badge export and cargo scan.</p>}
              </>
            ) : (
              <p>Recover all five evidence fragments to unlock the accusation.</p>
            )}
          </div>

          <button className="reset-button" type="button" onClick={resetCase}>Reset case file</button>
        </aside>
      </section>

      {instructionsOpen && (
        <div
          className="play-guide"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeInstructions();
          }}
        >
          <section
            className="guide-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guide-title"
            aria-describedby="guide-summary"
            tabIndex={-1}
            ref={guideDialogRef}
          >
            <header className="guide-header">
              <div>
                <span className="guide-kicker">FIELD MANUAL / NT-0217</span>
                <h2 id="guide-title">How to play NULL TRACE</h2>
              </div>
              <button className="guide-close" type="button" onClick={closeInstructions} aria-label="Close how to play">
                ×
              </button>
            </header>

            <p className="guide-summary" id="guide-summary">
              You are a forensic query analyst. Solve each lead by writing SQL against the evidence database—there is no multiple choice and no single required query.
            </p>

            <ol className="guide-steps">
              <li>
                <span>01</span>
                <div><strong>Read the active lead</strong><p>The left panel tells you what evidence to find and which SQL skill will help.</p></div>
              </li>
              <li>
                <span>02</span>
                <div><strong>Inspect the database</strong><p>Use the schema bar to browse tables and columns. Selecting a table loads a safe preview query.</p></div>
              </li>
              <li>
                <span>03</span>
                <div><strong>Write and run SQL</strong><p>Edit the query in the center terminal, then choose Run Query or press Ctrl/⌘ + Enter.</p></div>
              </li>
              <li>
                <span>04</span>
                <div><strong>Recover evidence</strong><p>When your result contains the right facts, the lead is logged automatically and the next one unlocks.</p></div>
              </li>
            </ol>

            <div className="guide-reference">
              <div className="guide-query">
                <span>SAFE STARTER QUERY</span>
                <code>SELECT *{"\n"}FROM system_events{"\n"}LIMIT 20;</code>
              </div>
              <div className="guide-notes">
                <div><strong>Need help?</strong><p>Decrypt hints one at a time. The final hint provides a complete example query.</p></div>
                <div><strong>Nothing can break.</strong><p>The case runs in read-only mode, and your progress is saved on this device.</p></div>
                <div><strong>Close the case.</strong><p>Recover all five fragments, review the ledger, and submit your final accusation.</p></div>
              </div>
            </div>

            <footer className="guide-footer">
              <span>Press Esc at any time to close this window.</span>
              <button type="button" onClick={closeInstructions}>Begin investigation →</button>
            </footer>
          </section>
        </div>
      )}

      {verdict === "correct" && (
        <div className="case-closed" role="dialog" aria-modal="true" aria-labelledby="case-closed-title">
          <div className="closed-card">
            <span className="closed-code">CASE NT-0217 / RESOLVED</span>
            <h2 id="case-closed-title">You found the ghost in the machine.</h2>
            <p>Mara Voss engineered the sixty-second blackout, exported Quell&apos;s badge template, and moved the 4.8kg Mnemosyne Core through locker B-19 toward Shuttle Bay E.</p>
            <div className="closed-stats">
              <div><span>EVIDENCE</span><strong>5 / 5</strong></div>
              <div><span>HINTS USED</span><strong>{Object.values(hintCounts).reduce((sum, count) => sum + count, 0)}</strong></div>
              <div><span>VERDICT</span><strong>CONFIRMED</strong></div>
            </div>
            <blockquote>“A clean database is a story. A dirty one is a confession.”</blockquote>
            <button type="button" onClick={resetCase}>Reopen the case</button>
          </div>
        </div>
      )}
    </main>
  );
}
