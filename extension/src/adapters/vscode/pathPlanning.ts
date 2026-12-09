/**
 * Le tre procedure che chiedono al modello di scrivere nel percorso (ROADMAP passo 26): il prossimo passo (ADR-011),
 * un sentiero breve per una funzionalità o un bug (ADR-014) e lo scheletro di un file (ADR-003).
 * Hanno la stessa forma: preparare il contesto, chiamare il modello, registrare la spesa, presentare una proposta.
 * `PathView` le chiama passando un `PlanningHost`: così qui non servono i suoi campi privati.
 */
import * as vscode from "vscode";
import { canScaffold } from "../../core/commands";
import { estimateCost, type Price } from "../../core/cost";
import { isExcluded } from "../../core/exclude";
import type { Lang } from "../../core/i18n";
import { NOTICE_TEXT } from "../../core/i18n";
import type { ExperienceLevel, Usage } from "../../core/model";
import type { StepView } from "../../core/path";
import { PLAN_LIMITS, selectPlanFiles } from "../../core/pathLogic";
import { appendSection, buildPathMessage, buildPlanMessage, insertStep, nextStep, parseRoadmap, pathTitle, planToSection, PlanStep, type PlanFile } from "../../core/plan";
import type { MentorModel } from "../../core/ports";
import type { Ghost } from "../../core/prompt";
import { buildScaffoldMessage, composeScaffold, Scaffold } from "../../core/scaffold";
import { nextSectionNumber, sectionWord } from "../../core/sections";
import type { DiaryWriter } from "../store/diaryStore";
import { WorkspaceStore } from "../store/workspaceStore";
import { isWithheld, userPatterns } from "./exclusions";
import { readText } from "./fileText";
import type { ProposalDocs } from "./proposals";

/** Quello che serve per preparare un passo con il modello (ADR-011). */
export interface PlannerDeps {
  /** Il modello del fantasmino roadmap (#20). */
  mentor(ghost?: Ghost): Promise<MentorModel>;
  systemPrompt(): Promise<string>;
  /** Il livello per quel file, o del progetto senza percorso (roadmap #23). */
  level(path?: string | null): ExperienceLevel;
  /** Il livello scelto nell'onboarding diventa quello del progetto. */
  setLevel(level: ExperienceLevel): Promise<void>;
  priceFor(mentor: MentorModel): Price | undefined;
  record(entry: { provider: string; model: string; usage: Usage; costUsd: number | null }): Promise<void>;
  proposals: ProposalDocs;
}

/**
 * Una proposta del modello in attesa di risposta (passo, sentiero o scheletro). Resta nel pannello finché lo sviluppatore
 * non sceglie: chiudere la notifica non la perde, e non si paga di nuovo la chiamata per riaverla.
 */
export interface Offer {
  label: string;
  text: string;
  acceptLabel: string;
  diff: () => Promise<void>;
  accept: () => Promise<void>;
  edit: () => Promise<void>;
}

/** Quello che le procedure chiedono a `PathView`: lo stato da leggere e le azioni da far fare. */
export interface PlanningHost {
  readonly root: vscode.Uri | undefined;
  /** `.pebble/percorso.md`. */
  readonly uri: vscode.Uri | undefined;
  readonly planner: PlannerDeps | undefined;
  readonly lang: Lang;
  /** Il testo di percorso.md com'è adesso, o null se il file non c'è. */
  readonly text: string | null;
  readonly diary: DiaryWriter | undefined;
  /** True mentre una procedura gira: la seconda richiesta non parte. */
  planning: boolean;
  currentStep(): StepView | undefined;
  hasOffer(): boolean;
  remindOffer(): Promise<void>;
  /** Ridisegna il pannello con lo stato di adesso. */
  reload(): void;
  refresh(): Promise<void>;
  present(offer: Offer): void;
  showProposalDiff(proposed: string, title: string): Promise<void>;
  writePath(content: string): Promise<void>;
  schedule(runTests: boolean, delayMs: number): void;
}

const errText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

// ---------- il prossimo passo (ADR-011) ----------

/** Scompone il prossimo passo della roadmap dal codice com'è adesso e lo propone come diff. */
export async function planNext(h: PlanningHost): Promise<void> {
  const root = h.root;
  const uri = h.uri;
  const planner = h.planner;
  if (!root || !uri || !planner || h.planning) return;
  if (h.hasOffer()) return h.remindOffer();
  const lang = h.lang;
  const N = NOTICE_TEXT[lang];
  h.planning = true;
  h.reload();
  try {
    const ctx = await new WorkspaceStore(root).load();
    const step = nextStep(parseRoadmap(ctx.roadmap ?? ""), h.text);
    if (!step) {
      void vscode.window.showInformationMessage(ctx.roadmap ? N.closeStepFirst : N.noRoadmap);
      return;
    }
    const files = await planFiles(root);
    const message = buildPlanMessage(ctx, step, h.text, files, planner.level(), lang);
    const mentor = await planner.mentor("roadmap");
    const { data, usage } = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: N.preparingStep(step.n, step.title) },
      async () => mentor.generate(await planner.systemPrompt(), message, PlanStep, "plan_step"),
    );
    await planner.record({ provider: mentor.provider, model: mentor.model, usage, costUsd: estimateCost(usage, planner.priceFor(mentor)) });

    const { markdown, dropped } = planToSection(data, step, lang);
    const proposed = insertStep(h.text, markdown, step.n, lang);
    if (proposed === null) {
      void vscode.window.showWarningMessage(N.stepHasDone(step.n));
      return;
    }
    const extra = [data.reading, data.question ? N.question(data.question) : "", dropped.length ? N.droppedConditions(dropped.length) : ""]
      .filter(Boolean)
      .join(" ");
    // Al momento della risposta si riparte dal percorso di allora: nel frattempo lo sviluppatore può averlo cambiato.
    const fresh = () => insertStep(h.text, markdown, step.n, lang);
    h.present({
      label: `${sectionWord("step", lang)} ${step.n} · ${step.title}`,
      text: N.stepProposal(data.tasks.length, step.n, step.title, extra),
      acceptLabel: N.accept,
      diff: () => h.showProposalDiff(fresh() ?? proposed, N.diffStepTitle(step.n)),
      accept: async () => {
        const now = fresh();
        if (now === null) return void vscode.window.showWarningMessage(N.stepHasDone(step.n));
        await h.writePath(now);
        h.diary?.append({ kind: "stepPlanned", tasks: data.tasks.length }, { n: step.n, title: step.title });
        void vscode.window.showInformationMessage(N.stepAdded(step.n));
        h.schedule(true, 300);
      },
      edit: () => reviewInEditor(uri, fresh() ?? proposed, N.reviewInEditor(N.stepInEditor)),
    });
  } catch (err) {
    void vscode.window.showErrorMessage(N.stepFailed(errText(err)));
  } finally {
    h.planning = false;
    await h.refresh();
  }
}

// ---------- sentieri brevi per una funzionalità o un bug (ADR-014) ----------

/** Chiede una frase, prepara un sentiero di 2-6 compiti dal codice com'è adesso e lo propone come diff. */
export async function newPath(h: PlanningHost, kind: "feature" | "bug"): Promise<void> {
  const root = h.root;
  const uri = h.uri;
  const planner = h.planner;
  if (!root || !uri || !planner || h.planning) return;
  if (h.hasOffer()) return h.remindOffer();
  const lang = h.lang;
  const N = NOTICE_TEXT[lang];
  const description = await vscode.window.showInputBox({
    prompt: kind === "bug" ? N.newBugPrompt : N.newFeaturePrompt,
    placeHolder: kind === "bug" ? N.newBugPlaceholder : N.newFeaturePlaceholder,
    ignoreFocusOut: true,
  });
  if (!description?.trim()) return;
  const n = nextSectionNumber(h.text, kind);
  const title = pathTitle(description);
  const label = `${sectionWord(kind, lang)} ${n} · ${title}`;
  h.planning = true;
  h.reload();
  try {
    const ctx = await new WorkspaceStore(root).load();
    const message = buildPathMessage(ctx, kind, description, h.text, await planFiles(root), planner.level(), lang);
    const mentor = await planner.mentor("roadmap");
    const { data, usage } = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: N.preparingPath(label) },
      async () => mentor.generate(await planner.systemPrompt(), message, PlanStep, "plan_path"),
    );
    await planner.record({ provider: mentor.provider, model: mentor.model, usage, costUsd: estimateCost(usage, planner.priceFor(mentor)) });
    const { markdown, dropped } = planToSection(data, { n, title, text: description }, lang, kind);
    const extra = [data.reading, data.question ? N.question(data.question) : "", dropped.length ? N.droppedConditions(dropped.length) : ""].filter(Boolean).join(" ");
    const fresh = () => appendSection(h.text, markdown, lang);
    h.present({
      label,
      text: N.pathProposal(data.tasks.length, label, extra),
      acceptLabel: N.accept,
      diff: () => h.showProposalDiff(fresh(), N.diffPathTitle(label)),
      accept: async () => {
        const now = fresh();
        if (h.text === null) {
          await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(uri, ".."));
          await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(now));
          await h.refresh();
        } else await h.writePath(now);
        h.diary?.append({ kind: "stepPlanned", tasks: data.tasks.length }, { n, title, kind });
        void vscode.window.showInformationMessage(N.pathAdded(label));
        h.schedule(true, 300);
      },
      edit: () => reviewInEditor(uri, fresh(), N.reviewInEditor(N.stepInEditor)),
    });
  } catch (err) {
    void vscode.window.showErrorMessage(N.pathFailed(errText(err)));
  } finally {
    h.planning = false;
    await h.refresh();
  }
}

// ---------- prepara il file (ADR-003) ----------

/** Scheletro di un file nuovo: le parti dal modello, il testo composto da Pebble, un diff da accettare. */
export async function scaffold(h: PlanningHost, path?: string, taskLine?: number): Promise<void> {
  const root = h.root;
  const planner = h.planner;
  if (!root || !planner) return;
  if (h.hasOffer()) return h.remindOffer();
  const lang = h.lang;
  const N = NOTICE_TEXT[lang];
  const step = h.currentStep();
  const fromTask = step?.tasks.find((t) => t.line === taskLine) ?? step?.tasks.find((t) => t.current);
  const target = path ?? (await vscode.window.showInputBox({ prompt: N.whichFile, value: fromTask?.files[0] ?? "src/" }));
  if (!target?.trim()) return;
  const rel = target.trim().replace(/^\.?\//, "");
  // Uno scheletro è TypeScript/JavaScript: un manifest vuoto spunterebbe "file package.json" senza che ci sia niente.
  if (!canScaffold(rel)) return void vscode.window.showInformationMessage(N.notScaffoldable(rel));
  const uri = vscode.Uri.joinPath(root, ...rel.split("/"));
  const existing = await readText(uri);
  if (existing?.trim()) {
    void vscode.window.showInformationMessage(N.fileHasCode(rel));
    return;
  }
  try {
    const ctx = await new WorkspaceStore(root).load();
    const task = fromTask && { title: fromTask.title, todo: fromTask.todo, signature: fromTask.signature, when: fromTask.when.map((w) => w.text) };
    const signatures = (step?.tasks ?? []).map((t) => t.signature).filter((x): x is string => !!x);
    const message = buildScaffoldMessage(ctx, rel, task, await planFiles(root), planner.level(rel), signatures, lang);
    const mentor = await planner.mentor("roadmap");
    const { data, usage } = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: N.preparingFile(rel) },
      async () => mentor.generate(await planner.systemPrompt(), message, Scaffold, "scaffold"),
    );
    await planner.record({ provider: mentor.provider, model: mentor.model, usage, costUsd: estimateCost(usage, planner.priceFor(mentor)) });
    const { text, dropped } = composeScaffold(data, rel, lang);
    if (!text.trim()) return void vscode.window.showInformationMessage(N.emptyScaffold(rel));
    const note = dropped.length ? N.droppedParts(dropped.length) : "";
    const key = `scheletro-${Date.now()}`;
    h.present({
      label: rel,
      text: N.fileProposal(rel, note),
      acceptLabel: N.createFile,
      diff: async () => {
        const left = planner.proposals.put(`${key}/vuoto`, "");
        const right = planner.proposals.put(`${key}/${rel}`, text);
        await vscode.commands.executeCommand("vscode.diff", left, right, N.diffFileTitle(rel));
      },
      accept: async () => {
        // Nel frattempo il file può essere nato: non si sovrascrive il codice di nessuno.
        if ((await readText(uri))?.trim()) return void vscode.window.showInformationMessage(N.fileHasCode(rel));
        await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(uri, ".."));
        await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(text));
        h.diary?.append({ kind: "scaffold", path: rel });
        await vscode.window.showTextDocument(uri);
        h.schedule(true, 500);
      },
      edit: () => reviewInEditor(uri, text, N.reviewInEditor(N.skeletonInEditor)),
    });
  } catch (err) {
    void vscode.window.showErrorMessage(N.fileFailed(errText(err)));
  }
}

// ---------- aiuti comuni ----------

/**
 * "Revisiona e modifica": la proposta entra nell'editor come modifica non salvata.
 * Salvare la conferma, annullare o chiudere senza salvare la scarta. Per un file nuovo si apre
 * un documento senza titolo già associato al percorso giusto: salvandolo, il file nasce lì.
 */
async function reviewInEditor(uri: vscode.Uri, content: string, what: string): Promise<void> {
  let exists = true;
  try {
    await vscode.workspace.fs.stat(uri);
  } catch {
    exists = false;
  }
  const target = exists ? uri : uri.with({ scheme: "untitled" });
  const doc = await vscode.workspace.openTextDocument(target);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(target, new vscode.Range(0, 0, doc.lineCount, 0), content);
  await vscode.workspace.applyEdit(edit);
  await vscode.window.showTextDocument(doc, { preview: false });
  void vscode.window.showInformationMessage(what);
}

const PLAN_EXCLUDE = "{**/node_modules/**,**/.git/**,**/out/**,**/dist/**,**/build/**,**/.pebble/**,**/coverage/**,**/*.vsix,**/package-lock.json,**/yarn.lock,**/pnpm-lock.yaml}";

/** Elenco dei file del progetto, con il contenuto di quelli piccoli e rilevanti (manifest, sorgenti, test). */
async function planFiles(root: vscode.Uri): Promise<PlanFile[]> {
  const uris = await vscode.workspace.findFiles(new vscode.RelativePattern(root, "**/*"), PLAN_EXCLUDE, 300);
  const extra = userPatterns();
  const rel = uris.map((u) => ({ uri: u, path: vscode.workspace.asRelativePath(u, false) })).filter((f) => !isExcluded(f.path, extra));
  const byPath = new Map(rel.map((f) => [f.path, f.uri]));
  // Un file trattenuto (core/exclude, git) resta nell'elenco ma senza contenuto: read restituisce null.
  const read = async (p: string) => {
    const u = byPath.get(p);
    return u && !(await isWithheld(u)) ? readText(u) : null;
  };
  return selectPlanFiles([...byPath.keys()], read, PLAN_LIMITS);
}
