import { fake, resetFake, state } from "./helpers/vscodeFake";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { MentorSession, type SessionDeps } from "../src/adapters/vscode/mentorSession";
import { ProposalDocs } from "../src/adapters/vscode/proposals";
import { ProviderError } from "../src/adapters/llm/errors";
import { CHAT_TEXT } from "../src/core/i18n";

const C = CHAT_TEXT.en;

beforeEach(() => resetFake());

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "pebble-session-"));
}

type Item = { kind: string; text?: string; label?: string; html?: string; actions?: { id: string; label: string; primary?: boolean }[] };

/** Un pannello finto: tiene quello che la sessione gli manda. */
function fakeView() {
  const items: Item[] = [];
  const cleared: string[] = [];
  const view = {
    items,
    cleared,
    thinkingCalls: 0,
    doneCalls: 0,
    push: (i: Item) => void items.push(i),
    clear: () => void (items.length = 0),
    clearActions: (id: string) => void cleared.push(id),
    thinking() {
      view.thinkingCalls++;
    },
    done() {
      view.doneCalls++;
    },
    reveal: async () => undefined,
  };
  return view;
}

type Answer = { answer: string; decisionChanges: unknown[] };

function setup(opts: { answers?: (Answer | Error)[]; settings?: Record<string, unknown>; gate?: Promise<void> } = {}) {
  const view = fakeView();
  const messages: string[] = [];
  const recorded: unknown[] = [];
  const queue = [...(opts.answers ?? [{ answer: "risposta", decisionChanges: [] }])];
  const mentor = {
    provider: "test",
    model: "m",
    generate: async (_s: string, msg: string) => {
      messages.push(msg);
      await opts.gate;
      const next = queue.length > 1 ? queue.shift()! : queue[0]!;
      if (next instanceof Error) throw next;
      return { data: next, usage: { inputTokens: 1, outputTokens: 1 } };
    },
  };
  const memento = new Map<string, unknown>();
  const deps = {
    mentor: async () => mentor,
    level: () => "mid",
    systemPrompt: async () => "system",
    priceFor: () => undefined,
    record: async (e: unknown) => void recorded.push(e),
    setting: <T>(key: string, fallback: T): T => (opts.settings && key in opts.settings ? (opts.settings[key] as T) : fallback),
    workspaceState: { get: (k: string) => memento.get(k), update: async (k: string, v: unknown) => void memento.set(k, v) },
    lang: () => "en",
  } as unknown as SessionDeps;
  const session = new MentorSession(view as never, { set() {} } as never, deps, new ProposalDocs());
  return { session, view, messages, recorded };
}

const ids = (i: Item | undefined) => (i?.actions ?? []).map((a) => a.id);

// ---------- avvio ----------

test("senza una cartella aperta l'avvio non dice nulla", async () => {
  const { session, view } = setup();
  await session.start();
  assert.equal(view.items.length, 0);
});

test("con un bootstrap e senza .pebble/, senza avvio automatico, offre di leggerlo", async () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "bootstrap.md"), "# progetto");
  state.root = root;
  const { session, view } = setup({ settings: { autoStart: false } });
  await session.start();
  assert.equal(view.items.length, 1);
  assert.deepEqual(ids(view.items[0]), ["init"]);
});

test("senza bootstrap né codice propone di crearlo", async () => {
  state.root = tmp();
  const { session, view } = setup();
  await session.start();
  assert.deepEqual(ids(view.items[0]), ["create-bootstrap"]);
});

test("con codice già presente e senza .pebble/ propone di adottare il progetto", async () => {
  state.root = tmp();
  const { session, view } = setup();
  (session as unknown as { deps: SessionDeps }).deps.hasCode = async () => true;
  await session.start();
  assert.deepEqual(ids(view.items[0]), ["adopt", "create-bootstrap"]);
});

test("un progetto già avviato dà il bentornato, e l'avvio per la stessa cartella vale una volta sola", async () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "bootstrap.md"), "# progetto");
  fs.mkdirSync(path.join(root, ".pebble"));
  state.root = root;
  const { session, view } = setup();
  await session.start();
  await session.start();
  assert.equal(view.items.length, 1);
  assert.equal(view.items[0]!.label, C.labelWelcomeBack);
  assert.deepEqual(ids(view.items[0]), ["next", "review"]);
});

// ---------- comandi e azioni ----------

test("/next apre il pannello Percorso e non chiama il modello", async () => {
  state.root = tmp();
  const { session, messages } = setup();
  await session.send("/next");
  assert.deepEqual(state.commands, ["pebble.path.focus"]);
  assert.equal(messages.length, 0);
});

test("/clear svuota la conversazione", async () => {
  state.root = tmp();
  const { session, view } = setup();
  await session.send("ciao");
  assert.ok(view.items.length > 0);
  await session.send("/clear");
  assert.equal(view.items.length, 0);
});

test("un'azione cmd: lancia il comando di VS Code", async () => {
  const { session } = setup();
  await session.action("cmd:pebble.openSettings");
  assert.deepEqual(state.commands, ["pebble.openSettings"]);
});

// ---------- chat ----------

test("una domanda mostra la domanda, la risposta con i pulsanti di approfondimento e registra la spesa", async () => {
  state.root = tmp();
  const { session, view, messages, recorded } = setup();
  await session.send("Perché questo test?");
  assert.equal(view.items[0]!.kind, "user");
  const reply = view.items[view.items.length - 1]!;
  assert.equal(reply.kind, "pebble");
  assert.match(reply.html ?? "", /risposta/);
  assert.deepEqual(ids(reply), ["follow:deep", "follow:example"]);
  assert.match(messages[0]!, /Perché questo test\?/);
  assert.equal(recorded.length, 1);
  assert.equal(view.thinkingCalls, 1);
  assert.equal(view.doneCalls, 1);
});

test("la seconda domanda porta con sé la prima risposta come storia", async () => {
  state.root = tmp();
  const { session, messages } = setup({ answers: [{ answer: "prima-risposta", decisionChanges: [] }] });
  await session.send("una");
  await session.send("due");
  assert.match(messages[1]!, /prima-risposta/);
});

test("un pulsante di approfondimento rilancia la domanda collegata", async () => {
  state.root = tmp();
  const { session, view, messages } = setup();
  await session.send("una");
  await session.action("follow:deep");
  assert.equal(messages.length, 2);
  assert.equal(view.items.filter((i) => i.kind === "user")[1]!.text, C.followDeep);
});

test("senza cartella aperta la chat risponde che serve una cartella e non chiama il modello", async () => {
  const { session, view, messages } = setup();
  await session.send("ciao");
  assert.equal(messages.length, 0);
  assert.match(view.items[view.items.length - 1]!.html ?? "", /folder/i);
});

test("due richieste insieme: la seconda, mentre la prima lavora, si scarta", async () => {
  state.root = tmp();
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { session, messages } = setup({ gate });
  const both = Promise.all([session.send("a"), session.send("b")]);
  // La risposta del modello arriva dopo secondi: intanto l'altra richiesta ha già tentato.
  await new Promise((r) => setTimeout(r, 150));
  release();
  await both;
  assert.equal(messages.length, 1);
});

// ---------- errori e Riprova ----------

test("errore di autenticazione: messaggio con 'imposta la chiave' e 'Riprova'; Riprova poi funziona", async () => {
  state.root = tmp();
  const { session, view, messages } = setup({
    answers: [new ProviderError("chiave rifiutata", "auth"), { answer: "ok-dopo", decisionChanges: [] }],
  });
  await session.send("ciao");
  const err = view.items[view.items.length - 1]!;
  assert.equal(err.kind, "error");
  assert.equal(err.text, "chiave rifiutata");
  assert.deepEqual(ids(err), ["cmd:pebble.setApiKey", "retry"]);
  assert.equal(view.doneCalls, 1);

  await session.action("retry");
  assert.equal(messages.length, 2);
  assert.match(view.items[view.items.length - 1]!.html ?? "", /ok-dopo/);
  assert.ok(view.cleared.includes("retry"));
});

test("errore di configurazione o di rete: porta alle impostazioni; un errore qualunque ha solo 'Riprova'", async () => {
  state.root = tmp();
  for (const [err, expected] of [
    [new ProviderError("manca il modello", "config"), ["cmd:pebble.openSettings", "retry"]],
    [new ProviderError("irraggiungibile", "network"), ["cmd:pebble.openSettings", "retry"]],
    [new Error("boh"), ["retry"]],
  ] as const) {
    const { session, view } = setup({ answers: [err] });
    await session.send("ciao");
    assert.deepEqual(ids(view.items[view.items.length - 1]), expected);
  }
});

// ---------- proposte di modifica alle decisioni ----------

const change = { target: null, title: "Usare Vitest", reason: "scelta del developer", content: "## ADR-001: Usare Vitest\n\nStato: accettata" };

test("una proposta di decisione si vede, si applica una volta sola e scrive il file", async () => {
  const root = tmp();
  state.root = root;
  const { session, view } = setup({ answers: [{ answer: "ecco", decisionChanges: [change] }] });
  await session.send("uso Vitest");
  const reply = view.items[view.items.length - 1]!;
  const apply = (reply.actions ?? []).find((a) => a.id.startsWith("adr-apply:"));
  assert.ok(apply, "manca il pulsante per applicare");
  assert.ok(ids(reply).some((i) => i.startsWith("adr-view:")));

  await session.action(apply!.id);
  const written = fs.readdirSync(path.join(root, ".pebble", "decisions"));
  assert.equal(written.length, 1);
  assert.match(written[0]!, /^ADR-001-/);
  assert.match(fs.readFileSync(path.join(root, ".pebble", "decisions", written[0]!), "utf8"), /Vitest/);
  assert.equal(state.shown.length, 1);
  assert.ok(view.cleared.includes(apply!.id));

  const before = view.items.length;
  await session.action(apply!.id);
  assert.equal(view.items.length, before, "una proposta già applicata non si applica due volte");
});

test("'Vedi' apre il confronto con la decisione proposta", async () => {
  state.root = tmp();
  const { session, view } = setup({ answers: [{ answer: "ecco", decisionChanges: [change] }] });
  await session.send("uso Vitest");
  const viewBtn = (view.items[view.items.length - 1]!.actions ?? []).find((a) => a.id.startsWith("adr-view:"))!;
  await session.action(viewBtn.id);
  assert.deepEqual(state.commands, ["vscode.diff"]);
});

test("al massimo tre proposte per risposta", async () => {
  state.root = tmp();
  const many = Array.from({ length: 5 }, (_, i) => ({ ...change, title: `Scelta ${i}` }));
  const { session, view } = setup({ answers: [{ answer: "ecco", decisionChanges: many }] });
  await session.send("x");
  const applies = (view.items[view.items.length - 1]!.actions ?? []).filter((a) => a.id.startsWith("adr-apply:"));
  assert.equal(applies.length, 3);
});

const plan = { reading: "letto", blockingQuestion: null, decisions: [], layers: "", folders: "", roadmap: [], start: "", question: null };

test("salvare senza un piano generato non fa nulla", async () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, ".pebble"));
  state.root = root;
  const { session, view } = setup();
  await session.action("save-plan");
  assert.equal(view.items.length, 0);
  assert.equal(fs.readdirSync(path.join(root, ".pebble")).length, 0);
});

test("salvare il piano su un .pebble/ esistente chiede conferma: annullare non scrive, confermare sì", async () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "bootstrap.md"), "# progetto");
  fs.mkdirSync(path.join(root, ".pebble"));
  state.root = root;
  const { session, view } = setup({ answers: [plan as never] });
  await session.init();
  const proposal = view.items[view.items.length - 1]!;
  assert.ok(ids(proposal).includes("save-plan"), JSON.stringify(proposal));

  state.warningAnswer = undefined; // finestra chiusa senza confermare
  await session.action("save-plan");
  assert.equal(fs.readdirSync(path.join(root, ".pebble")).length, 0, "annullato: niente scritto");

  state.warningAnswer = C.overwrite;
  await session.action("save-plan");
  assert.ok(fs.readdirSync(path.join(root, ".pebble")).length > 0, "confermato: i file ci sono");
  assert.equal(view.items[view.items.length - 1]!.label, C.labelSaved);
});

void fake;
