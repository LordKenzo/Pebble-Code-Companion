import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPanelModel, checkInfo, type PanelInputs } from "../src/core/pathModel";
import { NOTICE_TEXT } from "../src/core/i18n";
import { parsePath, type TaskState } from "../src/core/path";
import { taskKey } from "../src/core/pathLogic";
import type { ParsedTest } from "../src/core/tap";

const PATH = ["## Passo 1", "- [ ] Prima", "- [x] Seconda"].join("\n");

const base = (over: Partial<PanelInputs> = {}): PanelInputs => ({
  text: PATH,
  lang: "en",
  states: new Map(),
  run: undefined,
  lastCommand: undefined,
  testCommand: "node --test",
  running: false,
  roadmap: null,
  hasPlanner: true,
  planning: false,
  offer: null,
  onboarding: { hasBootstrap: false, hasCode: false, folder: { kind: "empty", projects: [] }, level: "mid" },
  ...over,
});

const t = (name: string, ok: boolean) => ({ name, ok }) as unknown as ParsedTest;

test("senza file di percorso: modello vuoto, hasFile falso", () => {
  const m = buildPanelModel(base({ text: null }));
  assert.equal(m.hasFile, false);
  assert.equal(m.total, 0);
  assert.equal(m.offer, null);
  assert.equal(m.next, null);
  assert.equal(m.roadmapSteps, null);
});

test("con il file: i compiti contano e hasFile è vero", () => {
  const m = buildPanelModel(base());
  assert.equal(m.hasFile, true);
  assert.equal(m.total, 2);
});

test("gli stati per chiave arrivano ai compiti", () => {
  const first = parsePath(PATH).tasks[0]!;
  const states = new Map<string, TaskState>([[taskKey(first), { status: "done" } as TaskState]]);
  const m = buildPanelModel(base({ states }));
  assert.equal(m.steps[0]!.tasks[0]!.state?.status, "done");
});

test("la proposta in attesa porta le etichette nella lingua scelta", () => {
  const offer = { label: "Step 2", text: "proposta", acceptLabel: "Accept" };
  const en = buildPanelModel(base({ offer }));
  assert.deepEqual(en.offer, { label: "Step 2", text: "proposta", accept: "Accept", edit: NOTICE_TEXT.en.reviewEdit, discard: NOTICE_TEXT.en.discard });
  const it = buildPanelModel(base({ offer, lang: "it" }));
  assert.equal(it.offer?.discard, NOTICE_TEXT.it.discard);
});

test("checkInfo: senza esecuzione solo comando e stato; il comando usato vince su quello delle impostazioni", () => {
  assert.deepEqual(checkInfo(base()), { running: false, command: "node --test" });
  assert.equal(checkInfo(base({ lastCommand: "swift test", running: true })).command, "swift test");
  assert.equal(checkInfo(base({ lastCommand: "swift test", running: true })).running, true);
});

test("checkInfo: conta test e falliti, taglia i nomi a 8 e riporta l'errore", () => {
  const tests = Array.from({ length: 10 }, (_, i) => t(`t${i}`, i % 2 === 0));
  const info = checkInfo(base({ run: { at: new Date(2026, 11, 9, 7, 5), tests, error: "boom" } }));
  assert.equal(info.tests, 10);
  assert.equal(info.failed, 5);
  assert.equal(info.names?.length, 8);
  assert.equal(info.error, "boom");
  assert.match(info.at!, /^\d{2}:\d{2}$/);
});

test("un'esecuzione con errore non dà test ai compiti, ma resta nel riepilogo", () => {
  const m = buildPanelModel(base({ run: { at: new Date(), tests: [t("a", true)], error: "x" } }));
  assert.equal(m.check.error, "x");
});

test("onboarding: cartella, progetto e livello passano così come sono", () => {
  const m = buildPanelModel(
    base({ roadmap: "  ", onboarding: { hasBootstrap: true, hasCode: true, folder: { kind: "container", projects: ["a", "b"] }, level: "senior" } }),
  );
  assert.equal(m.onboarding.bootstrap, true);
  assert.equal(m.onboarding.hasCode, true);
  assert.equal(m.onboarding.folder, "container");
  assert.deepEqual(m.onboarding.projects, ["a", "b"]);
  assert.equal(m.onboarding.level, "senior");
  assert.equal(m.onboarding.roadmap, false, "una roadmap di soli spazi non conta");
  assert.ok(m.onboarding.commonUnknowns.length > 0);
});

test("senza il pianificatore il prossimo passo non c'è", () => {
  assert.equal(buildPanelModel(base({ hasPlanner: false, roadmap: "## Step 1\n- a" })).next, null);
});

test("planning si riflette nel modello", () => {
  assert.equal(buildPanelModel(base({ planning: true })).planning, true);
});
