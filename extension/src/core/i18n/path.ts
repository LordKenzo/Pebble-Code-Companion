import { type Lang, q } from "./lang";

const pathIt = {
  noStep: "Senza passo",
  manual: "si spunta a mano",
  invalid: (raw: string) => `condizione non riconosciuta: ${raw}`,
  testsNotRun: "test non ancora lanciati",
  testMissing: (names: string[]) => `test non trovato: ${q(names)}`,
  testRed: (names: string[]) => `test rosso: ${q(names)}`,
  neverRed: (names: string[]) => `verde, ma non l'ho mai visto fallire: ${q(names)}. Rompi il codice un momento e guarda se il test se ne accorge.`,
  filesNotChecked: "file non ancora controllati",
  fileMissing: (p: string) => `manca ${p}`,
  fileNoExport: (p: string, xs: string[]) => `${p} non esporta ${xs.join(", ")}`,
  errorsNotChecked: "errori non ancora controllati",
  errorsIn: (n: number, p: string) => `${n} ${n === 1 ? "errore" : "errori"} in ${p}`,
  depsNotChecked: "dipendenze non ancora controllate",
  depMissing: (xs: string[]) => `manca la dipendenza ${xs.join(", ")} (npm install -D ${xs.join(" ")})`,
  scriptsNotChecked: "script di package.json non ancora controllati",
  scriptMissing: (name: string, text: string) => `in package.json manca lo script "${name}" (deve contenere "${text}")`,
  scriptDiffers: (name: string, text: string, now: string) => `lo script "${name}" è "${now}": deve contenere "${text}"`,
  descScript: (name: string, text: string) => `script "${name}" con "${text}"`,
  expScript: (name: string, text: string) => `In package.json, dentro "scripts", la voce "${name}" contiene "${text}".`,
  sumScript: "script",
  // condizioni in breve, per il dettaglio del compito e il contesto del modello
  descTests: (names: string[]) => (names.length === 1 ? `passa un test che si chiama "${names[0]}"` : `passano i test che si chiamano ${q(names)}`),
  descFile: (p: string, xs: string[]) => (xs.length ? `${p} esporta ${xs.join(", ")}` : `esiste ${p}`),
  descNoErrors: (p: string) => `nessun errore in ${p}`,
  descDependency: (xs: string[]) => `${xs.join(", ")} tra le dipendenze`,
  descManual: "a mano",
  descInvalid: (raw: string) => `non riconosciuta: ${raw}`,
  // "Cosa mi aspetto"
  expTests1: (name: string) => `Un test verde che si chiama "${name}" (basta che il nome contenga queste parole).`,
  expTestsN: (names: string[]) => `${names.length} test verdi, uno per caso, con questi nomi: ${q(names)} (basta che il nome li contenga).`,
  expFileExports: (p: string, xs: string[]) => `Il file ${p}, che esporta ${xs.join(", ")}.`,
  expFile: (p: string) => `Il file ${p} (basta che esista).`,
  expNoErrors: (p: string) => `Nessun errore di TypeScript in ${p}: niente sottolineature rosse nell'editor.`,
  expDependency1: (n: string) => `${n} installato nel progetto, cioè presente in package.json.`,
  expDependencyN: (xs: string[]) => `${xs.join(", ")} installati nel progetto, cioè presenti in package.json.`,
  expManual: "Lo spunti tu, quando ti sembra fatto.",
  expInvalid: (raw: string) => `Questa condizione in percorso.md non la capisco: "${raw}". Scrivila come test "nome", file percorso, nessun errore in percorso, dipendenza nome oppure a mano.`,
  // riassunto accanto al titolo
  sumManual: "a mano",
  sumTests: (n: number) => `${n} test`,
  sumFile: "file",
  sumNoErrors: "0 errori",
  sumDependency: "dipendenze",
  sumInvalid: "condizione da correggere",
  // chiavi scritte da Pebble in percorso.md
  keyTodo: "fare",
  keySignature: "firma",
  keyDone: "fatto quando",
  condManual: "a mano",
  stepWord: "Passo",
  pathTitle: "Percorso",
};

const pathEn: typeof pathIt = {
  noStep: "No step",
  manual: "ticked by hand",
  invalid: (raw) => `unrecognised condition: ${raw}`,
  testsNotRun: "tests not run yet",
  testMissing: (names) => `test not found: ${q(names)}`,
  testRed: (names) => `red test: ${q(names)}`,
  neverRed: (names) => `green, but I have never seen it fail: ${q(names)}. Break the code for a moment and see whether the test notices.`,
  filesNotChecked: "files not checked yet",
  fileMissing: (p) => `${p} is missing`,
  fileNoExport: (p, xs) => `${p} does not export ${xs.join(", ")}`,
  errorsNotChecked: "errors not checked yet",
  errorsIn: (n, p) => `${n} ${n === 1 ? "error" : "errors"} in ${p}`,
  depsNotChecked: "dependencies not checked yet",
  depMissing: (xs) => `missing dependency ${xs.join(", ")} (npm install -D ${xs.join(" ")})`,
  scriptsNotChecked: "package.json scripts not checked yet",
  scriptMissing: (name, text) => `package.json has no "${name}" script (it must contain "${text}")`,
  scriptDiffers: (name, text, now) => `the "${name}" script is "${now}": it must contain "${text}"`,
  descScript: (name, text) => `"${name}" script with "${text}"`,
  expScript: (name, text) => `In package.json, under "scripts", the "${name}" entry contains "${text}".`,
  sumScript: "script",
  descTests: (names) => (names.length === 1 ? `a test named "${names[0]}" passes` : `the tests named ${q(names)} pass`),
  descFile: (p, xs) => (xs.length ? `${p} exports ${xs.join(", ")}` : `${p} exists`),
  descNoErrors: (p) => `no errors in ${p}`,
  descDependency: (xs) => `${xs.join(", ")} among the dependencies`,
  descManual: "by hand",
  descInvalid: (raw) => `unrecognised: ${raw}`,
  expTests1: (name) => `A green test named "${name}" (the name just needs to contain these words).`,
  expTestsN: (names) => `${names.length} green tests, one per case, with these names: ${q(names)} (the names just need to contain them).`,
  expFileExports: (p, xs) => `The file ${p}, exporting ${xs.join(", ")}.`,
  expFile: (p) => `The file ${p} (it just needs to exist).`,
  expNoErrors: (p) => `No TypeScript errors in ${p}: no red squiggles in the editor.`,
  expDependency1: (n) => `${n} installed in the project, that is listed in package.json.`,
  expDependencyN: (xs) => `${xs.join(", ")} installed in the project, that is listed in package.json.`,
  expManual: "You tick it yourself, when it feels done.",
  expInvalid: (raw) => `I don't understand this condition in percorso.md: "${raw}". Write it as test "name", file path, no errors in path, dependency name, or manual.`,
  sumManual: "by hand",
  sumTests: (n) => `${n} ${n === 1 ? "test" : "tests"}`,
  sumFile: "file",
  sumNoErrors: "0 errors",
  sumDependency: "dependencies",
  sumInvalid: "condition to fix",
  keyTodo: "do",
  keySignature: "signature",
  keyDone: "done when",
  condManual: "manual",
  stepWord: "Step",
  pathTitle: "Path",
};

export const PATH_TEXT: Record<Lang, typeof pathIt> = { it: pathIt, en: pathEn };

// ---------- scheletri dei file (core/scaffold) ----------

const scaffoldIt = {
  todo: "TODO(tu) Pseudocodice: trasformalo in codice, una riga alla volta.",
  exampleTest: "Un primo test completo, come esempio dello stile. Gli altri li scrivi tu.",
  todoTest: (name: string) => `TODO(tu) test: ${name}`,
};
const scaffoldEn: typeof scaffoldIt = {
  todo: "TODO(you) Pseudocode: turn it into code, one line at a time.",
  exampleTest: "A first complete test, as an example of the style. You write the others.",
  todoTest: (name) => `TODO(you) test: ${name}`,
};
export const SCAFFOLD_TEXT: Record<Lang, typeof scaffoldIt> = { it: scaffoldIt, en: scaffoldEn };

// ---------- bootstrap (core/bootstrap) ----------

const bootstrapIt = {
  defaultName: "Il mio progetto",
  title: (name: string) => `# ${name} — bootstrap`,
  what: "## Cosa devo fare",
  whatMissing: "_Da scrivere: cosa deve fare il progetto e per chi._",
  example: "Esempio d'uso che immagino:",
  constraints: "## Vincoli",
  constraintsMissing: "- _Da scrivere: linguaggio, piattaforma, regole che non si possono sbagliare._",
  unknowns: "## Non so ancora",
  unknownDefault: "Da dove cominciare",
  unknownStack: "Quale linguaggio e piattaforma usare",
  common: ["Come strutturare le cartelle", "Che test runner usare", "Come gestire gli errori e i casi anomali", "Quali librerie servono davvero", "Da dove cominciare"],
  guide: `# Nome del progetto — bootstrap

<!-- Scrivi con parole tue: non serve che sia perfetto. Pebble lo legge e ti propone come impostare il progetto. -->

## Cosa devo fare
<!-- Cosa deve fare il progetto e per chi, in poche righe. Se puoi, un esempio d'uso concreto. -->

## Vincoli
<!-- Linguaggio e piattaforma, librerie obbligatorie o vietate, e soprattutto le regole del dominio che non si possono sbagliare. -->
-

## Non so ancora
<!-- I dubbi: è proprio qui che Pebble ti aiuta di più. -->
- Come strutturare le cartelle
- Da dove cominciare
`,
};
const bootstrapEn: typeof bootstrapIt = {
  defaultName: "My project",
  title: (name) => `# ${name} — bootstrap`,
  what: "## What I want to build",
  whatMissing: "_To write: what the project should do, and for whom._",
  example: "How I imagine using it:",
  constraints: "## Constraints",
  constraintsMissing: "- _To write: language, platform, rules that must not go wrong._",
  unknowns: "## What I don't know yet",
  unknownDefault: "Where to start",
  unknownStack: "Which language and platform to use",
  common: ["How to structure the folders", "Which test runner to use", "How to handle errors and edge cases", "Which libraries are really needed", "Where to start"],
  guide: `# Project name — bootstrap

<!-- Write it in your own words: it does not need to be perfect. Pebble reads it and suggests how to set the project up. -->

## What I want to build
<!-- What the project should do and for whom, in a few lines. If you can, a concrete example of use. -->

## Constraints
<!-- Language and platform, required or forbidden libraries, and above all the domain rules that must not go wrong. -->
-

## What I don't know yet
<!-- Your doubts: this is exactly where Pebble helps the most. -->
- How to structure the folders
- Where to start
`,
};
export const BOOTSTRAP_TEXT: Record<Lang, typeof bootstrapIt> = { it: bootstrapIt, en: bootstrapEn };
