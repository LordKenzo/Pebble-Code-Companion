import { fake, resetFake, state } from "./helpers/vscodeFake";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { SignalCollector, type CollectorSettings } from "../src/adapters/signals/collector";
import { isWithheld } from "../src/adapters/vscode/exclusions";
import { createMentor, type ProviderSettings } from "../src/adapters/llm/factory";
import { ProviderError } from "../src/adapters/llm/errors";
import { NOTICE_TEXT } from "../src/core/i18n";

beforeEach(() => resetFake());

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "pebble-test-"));
}

function collector(root: string, over: Partial<CollectorSettings> = {}): SignalCollector {
  const settings: CollectorSettings = { testCommand: "node child.js", timeoutSeconds: 20, lang: "en", ...over };
  return new SignalCollector(fake.Uri.file(root) as never, () => settings);
}

// ---------- SignalCollector ----------

test("cartella non attendibile: nessun comando parte e l'errore lo dice", async () => {
  const root = tmp();
  const marker = path.join(root, "ran.txt");
  fs.writeFileSync(path.join(root, "child.js"), `require('fs').writeFileSync(${JSON.stringify(marker)}, 'x')`);
  state.isTrusted = false;
  const run = await collector(root).runOnce();
  assert.equal(run.error, NOTICE_TEXT.en.restricted);
  assert.deepEqual(run.tests, []);
  assert.equal(fs.existsSync(marker), false);
});

test("timeout: il comando viene fermato e l'errore dice quanti secondi", async () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "child.js"), "setTimeout(() => {}, 4000)");
  const started = Date.now();
  const run = await collector(root, { timeoutSeconds: 1 }).runOnce();
  assert.equal(run.error, NOTICE_TEXT.en.timeout(1));
  assert.ok(Date.now() - started < 3500, "deve tornare al timeout, non alla fine del comando");
});

test("tetto di 4 MB: l'output oltre il limite non entra nel risultato", async () => {
  const root = tmp();
  fs.writeFileSync(
    path.join(root, "child.js"),
    "process.stdout.write('TAP version 13\\nok 1 - early\\n');\n" +
      "process.stdout.write('x'.repeat(10 * 1024 * 1024) + '\\n');\n" +
      "process.stdout.write('ok 2 - late\\n');\n",
  );
  const run = await collector(root).runOnce();
  const names = run.tests.map((t) => t.name);
  assert.ok(names.includes("early"), JSON.stringify(run));
  assert.ok(!names.includes("late"), "la riga oltre il tetto non deve contare");
});

test("un comando che non produce risultati leggibili dà un errore, non una lista vuota muta", async () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "child.js"), "console.log('hello')");
  const run = await collector(root).runOnce();
  assert.deepEqual(run.tests, []);
  assert.equal(run.error, NOTICE_TEXT.en.noTap("node child.js"));
});

test("un comando che fallisce senza risultati riporta la prima riga dell'errore", async () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "child.js"), "console.error('boom: no tests'); process.exit(2)");
  const run = await collector(root).runOnce();
  assert.equal(run.error, "boom: no tests");
});

// ---------- scelta del provider ----------

const base: ProviderSettings = {
  provider: "anthropic",
  anthropicModel: "claude-test",
  anthropicEffort: "medium" as ProviderSettings["anthropicEffort"],
  openaiModel: "",
  localBaseUrl: "http://localhost:11434/v1",
  localModel: "",
  lang: "en",
};

function kindOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return e instanceof ProviderError ? e.kind : `other:${String(e)}`;
  }
  return undefined;
}

test("OpenAI senza modello è un errore di configurazione, senza chiave di autenticazione", () => {
  assert.equal(kindOf(() => createMentor({ ...base, provider: "openai" }, "key")), "config");
  assert.equal(kindOf(() => createMentor({ ...base, provider: "openai", openaiModel: "m" }, undefined)), "auth");
});

test("locale senza modello è un errore di configurazione; con il modello non serve la chiave", () => {
  assert.equal(kindOf(() => createMentor({ ...base, provider: "local" }, undefined)), "config");
  const m = createMentor({ ...base, provider: "local", localModel: "qwen3-coder:30b" }, undefined);
  assert.equal(m.model, "qwen3-coder:30b");
});

test("ogni provider produce un mentore con il suo modello", () => {
  assert.equal(createMentor({ ...base, provider: "anthropic" }, "key").model, "claude-test");
  assert.equal(createMentor({ ...base, provider: "openai", openaiModel: "gpt-test" }, "key").model, "gpt-test");
});

// ---------- isWithheld (passo 25) ----------

test("un segreto noto è trattenuto, un file normale no", async () => {
  const root = tmp();
  state.root = root;
  state.isTrusted = false; // niente git: qui conta solo il filtro per nome
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, ".env")) as never), true);
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, "api", ".env.local")) as never), true);
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, ".env.example")) as never), false);
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, "src", "a.ts")) as never), false);
});

test("i pattern di pebble.exclude valgono, e quelli non validi si ignorano", async () => {
  const root = tmp();
  state.root = root;
  state.isTrusted = false;
  state.config["exclude"] = ["*.sql", "generated/", "", 7];
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, "db", "dump.sql")) as never), true);
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, "src", "generated", "api.ts")) as never), true);
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, "src", "a.ts")) as never), false);
});

test("un documento che non è su disco non si trattiene mai", async () => {
  state.root = tmp();
  assert.equal(await isWithheld(new fake.Uri("untitled", ".env") as never), false);
});

test("git ignora il file: trattenuto solo in una cartella attendibile", async (t) => {
  const root = tmp();
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
  } catch {
    return t.skip("git non disponibile");
  }
  fs.writeFileSync(path.join(root, ".gitignore"), "ignored.txt\n");
  fs.writeFileSync(path.join(root, "ignored.txt"), "x");
  fs.writeFileSync(path.join(root, "kept.txt"), "x");
  state.root = root;
  const ignored = fake.Uri.file(path.join(root, "ignored.txt")) as never;
  const kept = fake.Uri.file(path.join(root, "kept.txt")) as never;
  assert.equal(await isWithheld(ignored), true);
  assert.equal(await isWithheld(kept), false);
  state.isTrusted = false;
  assert.equal(await isWithheld(ignored), false, "in Restricted Mode non si lancia git");
});

test("fuori da un repository git l'errore di git non esclude il file", async () => {
  const root = tmp();
  state.root = root;
  assert.equal(await isWithheld(fake.Uri.file(path.join(root, "a.ts")) as never), false);
});
