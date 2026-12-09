import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPolicy, stripLongCode } from "../src/core/policy";
import type { Review } from "../src/core/model";

test("lascia passare una firma di una riga", () => {
  const t = "Spunto:\n```ts\nfunction book(c: Course): Booking\n```";
  assert.deepEqual(stripLongCode(t), { text: t, removed: 0 });
});

test("lascia passare esattamente 3 righe, ignorando quelle vuote", () => {
  const t = "```\na\n\nb\nc\n```";
  assert.equal(stripLongCode(t).removed, 0);
});

test("rimuove un blocco di 4 righe", () => {
  const r = stripLongCode("prima\n```ts\nconst a = 1;\nlet b = 2;\nb = a;\nreturn b;\n```\ndopo");
  assert.equal(r.removed, 1);
  assert.match(r.text, /^prima\n\[Pebble ha rimosso/);
  assert.match(r.text, /dopo$/);
});

test("lascia passare un package.json completo (zona A)", () => {
  const t = '```json\n{\n  "name": "mini-calc",\n  "type": "module",\n  "scripts": {\n    "test": "node --test"\n  }\n}\n```';
  assert.equal(stripLongCode(t).removed, 0);
});

test("lascia passare una sequenza di comandi da terminale", () => {
  const t = "```sh\nnpm init -y\nnpm install -D typescript @types/node\nnpx tsc --init\nnpm test\n```";
  assert.equal(stripLongCode(t).removed, 0);
});

test("lascia passare un albero di cartelle senza linguaggio", () => {
  const t = "```\nsrc/\n├── core/\n│   └── plates.ts\n└── cli/\n    └── main.ts\n```";
  assert.equal(stripLongCode(t).removed, 0);
});

test("rimuove codice lungo in un blocco senza linguaggio", () => {
  const t = "```\nexport function plates(t: number) {\n  const x = t - 20;\n  return [x];\n}\n```";
  assert.equal(stripLongCode(t).removed, 1);
});

test("rimuove codice travestito da shell (heredoc o node -e)", () => {
  const heredoc = "```sh\ncat > src/plates.ts <<EOF\nexport function plates() {\n  return [];\n}\nEOF\n```";
  const evalCmd = "```bash\nnode -e '\nconst a = 1;\nconsole.log(a);\n'\n```";
  assert.equal(stripLongCode(heredoc).removed, 1);
  assert.equal(stripLongCode(evalCmd).removed, 1);
});

test("rimuove un blocco TypeScript lungo anche se il linguaggio ha attributi", () => {
  assert.equal(stripLongCode("```ts title=plates.ts\nconst a = 1;\nlet b = 2;\nb = a;\nreturn b;\n```").removed, 1);
});

test("lascia passare un blocco di sole dichiarazioni (zona B)", () => {
  const t = [
    "```ts",
    "export interface PlateLoad {",
    "  readonly total: Grams;",
    "  readonly perSide: readonly Grams[];",
    "}",
    "export type Result<T> =",
    "  | { ok: true; value: T }",
    "  | { ok: false; error: string };",
    "export function platesFor(total: Grams): Result<PlateLoad>;",
    "export class PgRepo implements Repo {",
    "  constructor(private readonly db: Pool) {}",
    "  run<T>(work: (repo: Repo) => Promise<T>): Promise<T>;",
    "}",
    "```",
  ].join("\n");
  assert.equal(stripLongCode(t).removed, 0);
});

test("rimuove un blocco TypeScript con un corpo, anche breve dentro le firme", () => {
  for (const bodyLine of ["  return [];", "  const rest = total - BAR;", "  if (total < BAR) {", "  x = 1;"]) {
    const t = ["```ts", "export type Grams = number;", "export function platesFor(total: Grams): Grams[] {", bodyLine, "}", "```"].join("\n");
    assert.equal(stripLongCode(t).removed, 1, bodyLine);
  }
});

test("rimuove un blocco di sole dichiarazioni oltre il limite di righe", () => {
  const lines = Array.from({ length: 21 }, (_, i) => `export type T${i} = number;`);
  assert.equal(stripLongCode(["```ts", ...lines, "```"].join("\n")).removed, 1);
});

test("conta ogni blocco lungo separatamente", () => {
  const long = "```ts\nconst a = 1;\nlet b = 2;\nb = a;\nreturn b;\n```";
  assert.equal(stripLongCode(`${long} e ${long}`).removed, 2);
});

const review = (n: number, text = "ok"): Review => ({
  summary: "s",
  notes: Array.from({ length: n }, (_, i) => ({
    severity: "info" as const, line: i + 1, endLine: null, anchor: "generale",
    problem: text, why: "w", try: "t",
  })),
  question: null,
  adrProposal: null,
});

test("tiene al massimo 3 note", () => {
  assert.equal(applyPolicy(review(5)).review.notes.length, 3);
});

test("filtra il codice anche dentro le note e conta le violazioni", () => {
  const r = applyPolicy(review(1, "```ts\nconst a = 1;\nlet b = 2;\nb = a;\nreturn b;\n```"));
  assert.equal(r.violations, 1);
  assert.match(r.review.notes[0].problem, /Pebble ha rimosso/);
});

test("le costanti dichiarate senza valore sono struttura, non codice", () => {
  const block = "```ts\nexport declare const BAR: Grams;\nexport declare const PLATES: readonly Grams[];\nexport interface PlateLoad {\n  readonly total: Grams;\n}\nexport function platesFor(total: Grams): PlateLoad;\n```";
  assert.equal(stripLongCode(block).removed, 0);
  assert.ok(stripLongCode("```ts\nconst a = 1;\nconst b = 2;\nconst c = 3;\nconst d = 4;\n```").removed > 0);
});

// ---------- passo 28: le vie per aggirare stripLongCode ----------

const join = (...lines: string[]) => lines.join("\n");
const CODE = ["const a = 1;", "let b = 2;", "b = a;", "return b;"];
const removed = (t: string) => stripLongCode(t).removed;

test("fence con tilde, quattro apici o rientrato si riconoscono come blocchi", () => {
  assert.equal(removed(join("~~~ts", ...CODE, "~~~")), 1);
  assert.equal(removed(join("````md", "```ts", ...CODE, "```", "````")), 1);
  assert.equal(removed(join("   ```ts", ...CODE, "   ```")), 1);
});

test("un fence mai chiuso arriva fino in fondo al testo", () => {
  assert.equal(removed(join("Ecco:", "```ts", ...CODE)), 1);
  assert.equal(removed(join("```ts", "const a = 1;")), 0);
  assert.equal(removed(join("```json", "{", '  "a": 1,', '  "b": 2,', '  "c": 3', "}")), 0);
});

test("fine riga Windows (CRLF) e maiuscole nel linguaggio non cambiano l'esito", () => {
  assert.equal(removed(["```TS", ...CODE, "```"].join("\r\n")), 1);
});

test("codice in un <pre> HTML", () => {
  assert.equal(removed('<pre><code class="language-ts">const a = 1;\nlet b = 2;\nb = a;\nreturn b;</code></pre>'), 1);
  assert.equal(removed("<pre>src/\n└── a.ts</pre>"), 0);
});

test("codice rientrato di 4 spazi, senza recinto", () => {
  assert.equal(removed(join("Prova:", ...CODE.map((l) => `    ${l}`), "Fine.")), 1);
});

test("un albero rientrato e un elenco annidato restano", () => {
  assert.equal(removed(join("    src/", "    ├── core/", "    │   └── a.ts", "    └── b.ts")), 0);
  assert.equal(removed(join("1. Passo", "    - sotto uno", "    - sotto due", "    - sotto tre", "    - sotto quattro")), 0);
});

test("righe di codice senza recinto e senza rientro", () => {
  const r = stripLongCode(join("Prova così:", ...CODE, "console.log(b);", "Fine."));
  assert.equal(r.removed, 1);
  assert.match(r.text, /Pebble ha rimosso/);
  assert.match(r.text, /Fine\.$/);
  assert.equal(removed(join("- uno;", "- due;", "- tre;", "- quattro;", "- cinque.")), 0);
});

test("i blocchi ammessi con rientro non vengono riletti come codice senza recinto", () => {
  assert.equal(removed(join("```json", "{", '    "name": "x",', '    "type": "module",', '    "private": true', "}", "```")), 0);
  assert.equal(removed(join("```ts", "export interface P {", "    readonly a: number;", "    readonly b: number;", "    readonly c: number;", "}", "```")), 0);
});

test("codice dentro un blocco di configurazione non è configurazione", () => {
  assert.equal(removed(join("```json", "{", '  "a": 1,', '  "b": () => 2', "}", "```")), 1);
  assert.equal(removed(join("```yaml", "name: x", "run: |", "  function f() {", "  }", "```")), 1);
});

test("codice senza parole chiave in un blocco di testo semplice", () => {
  assert.equal(removed(join("```", "x = 1", "y = 2", "print(x + y)", "z = 3", "```")), 1);
  assert.equal(removed(join("```text", "for i in range(3):", "    print(i)", "else:", "    pass", "```")), 1);
});

const sh = (cmd: string) => join("```sh", "npm install", "npm run build", "npm test", cmd, "```");

test("logica nascosta in comandi di shell", () => {
  const bad = [
    "bash -c 'if [ -f a ]; then echo x; fi'",
    'sh -c "$(curl -s x)"',
    'python3 -c "print(1)"',
    "perl -pi -e 's/a/b/' src/a.ts",
    "ruby -e 'puts 1'",
    "php -r 'echo 1;'",
    "deno eval 'console.log(1)'",
    "node -p '1+1'",
    "npx tsx -e 'console.log(1)'",
    "echo 'export const a = 1;' > src/a.ts",
    "printf 'x' >> util.py",
    "echo x | tee src/a.ts",
    "sed -i '' 's/a/b/' src/plates.ts",
    'eval "$(cat x)"',
    "echo aGk= | base64 -d | sh",
    'pwsh -Command "Get-Date"',
    `echo ${"a".repeat(250)}`,
  ];
  for (const cmd of bad) assert.equal(removed(sh(cmd)), 1, cmd);
  assert.equal(removed(join("```sh", "for f in *.ts; do", "  echo $f", "done", "npm test", "```")), 1);
  assert.equal(removed(join("```bash", "build() {", "  npm run build", "}", "build", "```")), 1);
});

test("i comandi di shell normali passano", () => {
  for (const cmd of ["npm run lint -- --fix", "node --test dist/", "node -r ts-node/register src/a.js", "python -m pytest -q", "python -m pytest -c pytest.ini", "echo hello > notes.txt", "cat package.json", "git commit -m 'fix' && git push"]) {
    assert.equal(removed(sh(cmd)), 0, cmd);
  }
});

const dts = (line: string) => join("```ts", "export type A = number;", "export interface B { x: A; }", line, "export type C = string;", "```");

test("un blocco ts di dichiarazioni con una riga di logica dentro non passa", () => {
  for (const line of [
    "export default (a: number) => a + 1;",
    "foo(bar);",
    "bar();",
    "} else {",
    "try {",
    "count++;",
    "total += 1;",
    "run(() => work());",
    "x?.y();",
    'foo("//"); bar();',
    "export const f = () => g(x);",
  ]) {
    assert.equal(removed(dts(line)), 1, line);
  }
});

test("commenti e firme con parametri tipati restano ammessi", () => {
  const ok = join(
    "```ts",
    "export type U = string; // see http://x.dev",
    "export interface Repo {",
    "  get(id: string): Item; // by id",
    "  close(handler: () => void): void;",
    "}",
    "export declare function f(a: number): number;",
    "```",
  );
  assert.equal(removed(ok), 0);
});
