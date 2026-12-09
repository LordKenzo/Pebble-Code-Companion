/**
 * Le decisioni del pannello Percorso, senza VS Code (ROADMAP passo 26): quali caselle cambiano,
 * che eventi di diario nascono da una spunta a mano, quale compito va al fumetto, quali file vanno al piano.
 * `PathView` resta il collegamento con il webview; qui c'è la logica, con i suoi test.
 */
import { withCheckbox, type Task, type TaskState, type TaskView } from "./path";
import type { DiaryEvent } from "./diary";
import type { PlanFile } from "./plan";
import { VIEW_TEXT, type Lang } from "./i18n";

/** La chiave con cui si ritrova un compito tra una valutazione e l'altra. */
export const taskKey = (t: Pick<Task, "line" | "title">): string => `${t.line}:${t.title}`;

/** Il file è dentro il progetto e non in una cartella di build o di dipendenze? Vale per i file veri su disco. */
export function isInProject(rootFsPath: string | undefined, fsPath: string, scheme: string): boolean {
  return !!rootFsPath && scheme === "file" && fsPath.startsWith(rootFsPath) && !/[\\/](node_modules|\.git|out|dist)[\\/]/.test(fsPath);
}

export interface CheckboxEdit {
  line: number;
  text: string;
}

/**
 * Le sole righe da riscrivere perché la casella non corrisponde allo stato (ADR-007).
 * Uno stato "unknown" non decide: vale la casella com'è.
 */
export function checkboxEdits(tasks: readonly Task[], states: ReadonlyMap<string, TaskState>, lineText: (line: number) => string | undefined): CheckboxEdit[] {
  const out: CheckboxEdit[] = [];
  for (const task of tasks) {
    const state = states.get(taskKey(task));
    if (!state || state.status === "unknown") continue;
    const want = state.status === "done";
    if (want === task.checked) continue;
    const updated = withCheckbox(lineText(task.line), want);
    if (updated !== null) out.push({ line: task.line, text: updated });
  }
  return out;
}

/** Gli eventi di diario di una spunta a mano: il compito fatto o riaperto, e il passo chiuso se era l'ultimo. */
export function toggleEvents(all: readonly Task[], line: number, checked: boolean): { event: DiaryEvent; step: Task["step"] }[] {
  const task = all.find((t) => t.line === line);
  if (!task || task.checked === checked) return [];
  const out: { event: DiaryEvent; step: Task["step"] }[] = [
    { event: checked ? { kind: "taskDone", title: task.title } : { kind: "taskReopened", title: task.title }, step: task.step },
  ];
  const sameStep = all.filter((t) => t.step === task.step);
  if (checked && sameStep.every((t) => t.line === line || t.checked)) {
    out.push({ event: { kind: "stepClosed", done: sameStep.length, total: sameStep.length }, step: task.step });
  }
  return out;
}

/**
 * Il compito per il fumetto (ADR-009): tra quelli ancora aperti del passo corrente, prima quello che cita il file,
 * poi il compito attivo, poi il primo.
 */
export function pickHelpTask(openTasks: readonly TaskView[], filePath: string): TaskView | undefined {
  const mentions = (t: TaskView) => [t.title, t.todo ?? "", ...t.when.map((w) => w.text)].some((s) => s.includes(filePath));
  return openTasks.find(mentions) ?? openTasks.find((x) => x.current) ?? openTasks[0];
}

export interface PlanFileLimits {
  maxFile: number;
  maxTotal: number;
}

export const PLAN_LIMITS: PlanFileLimits = { maxFile: 8_000, maxTotal: 40_000 };

/** Manifest, sorgenti e test: i soli file di cui il piano legge il contenuto. */
export const isPlanRelevant = (p: string): boolean =>
  /^(package\.json|tsconfig[\w.]*\.json|pyproject\.toml)$/.test(p) || /^(src|test|tests|lib|app)\/.+\.(ts|tsx|js|mjs|py|go|rs|java|kt|swift)$/.test(p);

/**
 * L'elenco dei file del piano, con il contenuto dei piccoli e rilevanti entro un budget.
 * `read` restituisce null se il file non si legge o va trattenuto (core/exclude): resta nell'elenco, senza contenuto.
 */
export async function selectPlanFiles(paths: readonly string[], read: (path: string) => Promise<string | null>, limits: PlanFileLimits = PLAN_LIMITS): Promise<PlanFile[]> {
  let total = 0;
  const out: PlanFile[] = [];
  for (const path of [...paths].sort((a, b) => a.localeCompare(b))) {
    if (isPlanRelevant(path) && total < limits.maxTotal) {
      const text = await read(path);
      if (text !== null && text.length <= limits.maxFile) {
        total += text.length;
        out.push({ path, content: text });
        continue;
      }
    }
    out.push({ path });
  }
  return out;
}

/** "3 di 9" e il badge "6 compiti da fare", nella lingua scelta (ADR-012). */
export function viewHeading(done: number, total: number, lang: Lang): { description: string | undefined; badge: { value: number; tooltip: string } | undefined } {
  const T = VIEW_TEXT[lang];
  const left = total - done;
  return {
    description: total ? T.ofTotal.replace("{done}", String(done)).replace("{total}", String(total)) : undefined,
    badge: total && left > 0 ? { value: left, tooltip: T.tasksLeft.replace("{n}", String(left)) } : undefined,
  };
}

/** L'ora dell'ultima verifica, nel formato della lingua scelta (non sempre quello italiano). */
export function clockText(at: Date, lang: Lang): string {
  return at.toLocaleTimeString(lang === "it" ? "it-IT" : "en-GB", { hour: "2-digit", minute: "2-digit" });
}
