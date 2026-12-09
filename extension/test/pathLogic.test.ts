import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePath, type TaskState, type TaskView } from "../src/core/path";
import { checkboxEdits, clockText, isInProject, pickHelpTask, selectPlanFiles, taskKey, toggleEvents, viewHeading } from "../src/core/pathLogic";

const PATH = [
  "## Passo 1",
  "- [ ] Scrivere la prima funzione",
  "- [x] Preparare la cartella",
  "",
  "## Passo 2",
  "- [ ] Solo questo",
].join("\n");
const tasks = parsePath(PATH).tasks;
const lines = PATH.split("\n");

test("isInProject: dentro la radice sì, in node_modules o fuori no, e solo file su disco", () => {
  assert.equal(isInProject("/p", "/p/src/a.ts", "file"), true);
  assert.equal(isInProject("/p", "/p/node_modules/x/a.js", "file"), false);
  assert.equal(isInProject("/p", "/p/.git/HEAD", "file"), false);
  assert.equal(isInProject("/p", "/p/dist/a.js", "file"), false);
  assert.equal(isInProject("/p", "/other/a.ts", "file"), false);
  assert.equal(isInProject("/p", "/p/a.ts", "untitled"), false);
  assert.equal(isInProject(undefined, "/p/a.ts", "file"), false);
});

test("checkboxEdits: cambia solo le caselle che non corrispondono, e ignora unknown", () => {
  const [first, second, third] = tasks;
  assert.ok(first && second && third);
  const states = new Map<string, TaskState>([
    [taskKey(first), { status: "done" } as TaskState], // da spuntare
    [taskKey(second), { status: "done" } as TaskState], // già spuntato: niente
    [taskKey(third), { status: "unknown", reason: "" } as TaskState], // non decide
  ]);
  const edits = checkboxEdits(tasks, states, (l) => lines[l]);
  assert.equal(edits.length, 1);
  assert.equal(edits[0]!.line, first.line);
  assert.match(edits[0]!.text, /\[x\]/);
});

test("checkboxEdits: un compito senza stato o con riga che non c'è più non genera modifiche", () => {
  assert.deepEqual(checkboxEdits(tasks, new Map(), (l) => lines[l]), []);
  const states = new Map<string, TaskState>([[taskKey(tasks[0]!), { status: "done" } as TaskState]]);
  assert.deepEqual(checkboxEdits(tasks, states, () => undefined), []);
});

test("toggleEvents: spuntare l'ultimo compito del passo chiude anche il passo", () => {
  const last = tasks.find((t) => t.title.startsWith("Scrivere"))!;
  const ev = toggleEvents(tasks, last.line, true);
  assert.deepEqual(ev.map((e) => e.event.kind), ["taskDone", "stepClosed"]);
  assert.deepEqual(ev[1]!.event, { kind: "stepClosed", done: 2, total: 2 });
});

test("toggleEvents: se nel passo restano compiti aperti, niente chiusura", () => {
  const open = parsePath(["## Passo 1", "- [ ] a", "- [ ] b"].join("\n")).tasks;
  assert.deepEqual(toggleEvents(open, open[0]!.line, true).map((e) => e.event.kind), ["taskDone"]);
});

test("toggleEvents: togliere la spunta riapre, senza chiudere niente", () => {
  const done = tasks.find((t) => t.checked)!;
  assert.deepEqual(toggleEvents(tasks, done.line, false).map((e) => e.event.kind), ["taskReopened"]);
});

test("toggleEvents: nessun cambiamento o riga sconosciuta non scrive nel diario", () => {
  const done = tasks.find((t) => t.checked)!;
  assert.deepEqual(toggleEvents(tasks, done.line, true), []);
  assert.deepEqual(toggleEvents(tasks, 999, true), []);
});

const tv = (over: Partial<TaskView>): TaskView => ({
  line: 0, title: "t", checked: false, current: false, todo: null, signature: null, summary: "", when: [], files: [], scaffoldable: [], commands: [], expect: [], ...over,
});

test("pickHelpTask: il compito che cita il file vince sull'attivo, e questo sul primo", () => {
  const a = tv({ title: "a" });
  const b = tv({ title: "b", current: true });
  const c = tv({ title: "c", todo: "scrivi platesFor in src/plates.ts" });
  assert.equal(pickHelpTask([a, b, c], "src/plates.ts"), c);
  assert.equal(pickHelpTask([a, b, c], "src/altro.ts"), b);
  assert.equal(pickHelpTask([a, c], "src/altro.ts"), a);
  assert.equal(pickHelpTask([], "src/a.ts"), undefined);
});

test("pickHelpTask: il file citato in una condizione conta", () => {
  const a = tv({ title: "a" });
  const b = tv({ title: "b", when: [{ text: "file src/plates.ts", invalid: false }] });
  assert.equal(pickHelpTask([a, b], "src/plates.ts"), b);
});

test("selectPlanFiles: contenuto solo ai rilevanti e piccoli, l'elenco è completo e ordinato", async () => {
  const store: Record<string, string> = {
    "package.json": "{}",
    "src/b.ts": "b",
    "src/a.ts": "a",
    "README.md": "non rilevante",
    "src/big.ts": "x".repeat(50),
  };
  const read = async (p: string) => store[p] ?? null;
  const out = await selectPlanFiles(Object.keys(store), read, { maxFile: 10, maxTotal: 1000 });
  assert.deepEqual(out.map((f) => f.path), ["package.json", "README.md", "src/a.ts", "src/b.ts", "src/big.ts"].sort((x, y) => x.localeCompare(y)));
  const byPath = Object.fromEntries(out.map((f) => [f.path, f.content]));
  assert.equal(byPath["src/a.ts"], "a");
  assert.equal(byPath["README.md"], undefined);
  assert.equal(byPath["src/big.ts"], undefined);
});

test("selectPlanFiles: il budget totale ferma le letture; un file trattenuto resta senza contenuto", async () => {
  const reads: string[] = [];
  const read = async (p: string) => {
    reads.push(p);
    return p === "src/secret.ts" ? null : "12345";
  };
  const out = await selectPlanFiles(["src/a.ts", "src/b.ts", "src/c.ts", "src/secret.ts"], read, { maxFile: 100, maxTotal: 10 });
  assert.deepEqual(out.map((f) => f.content), ["12345", "12345", undefined, undefined]);
  assert.ok(!reads.includes("src/secret.ts") || out.find((f) => f.path === "src/secret.ts")?.content === undefined);
});

test("viewHeading: titolo e badge nella lingua scelta", () => {
  assert.deepEqual(viewHeading(3, 9, "en").description, "3 of 9");
  assert.deepEqual(viewHeading(3, 9, "it").description, "3 di 9");
  assert.equal(viewHeading(3, 9, "en").badge?.value, 6);
  assert.match(viewHeading(3, 9, "en").badge!.tooltip, /^6 tasks left/);
  assert.match(viewHeading(3, 9, "it").badge!.tooltip, /^6 compiti da fare/);
});

test("viewHeading: tutto fatto o niente compiti, nessun badge", () => {
  assert.equal(viewHeading(9, 9, "it").badge, undefined);
  assert.deepEqual(viewHeading(0, 0, "en"), { description: undefined, badge: undefined });
});

test("clockText: due cifre per ora e minuti, in tutte le lingue", () => {
  const d = new Date(2026, 11, 9, 7, 5);
  assert.match(clockText(d, "it"), /^\d{2}[:.]\d{2}$/);
  assert.match(clockText(d, "en"), /^\d{2}:\d{2}$/);
});
