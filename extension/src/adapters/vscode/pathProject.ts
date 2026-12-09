/**
 * Le azioni sulla cartella del progetto del pannello Percorso (ROADMAP passo 26): cartella nuova,
 * apri un progetto, scrivi bootstrap.md. `PathView` le lancia passando quello che serve.
 */
import * as vscode from "vscode";
import { folderNameFromBootstrap, type FolderInfo } from "../../core/folder";
import { NOTICE_TEXT, VIEW_TEXT, type Lang } from "../../core/i18n";
import { LEVELS, type ExperienceLevel as Level } from "../../core/model";
import { readText } from "./fileText";
import type { PlannerDeps } from "./pathPlanning";

/** Quello che queste azioni leggono e fanno fare alla vista. */
export interface ProjectHost {
  readonly root: vscode.Uri | undefined;
  readonly lang: Lang;
  readonly folder: FolderInfo;
  readonly planner: PlannerDeps | undefined;
  refresh(): Promise<void>;
}

/**
 * Il progetto nuovo in una cartella sua: Pebble la crea, ci sposta bootstrap.md se c'è e la apre.
 * Da lì la cartella aperta è di nuovo la radice del progetto, come si aspettano i compiti.
 */
export async function createProjectFolder(host: ProjectHost): Promise<void> {
  if (!host.root) return;
  const T = VIEW_TEXT[host.lang];
  const bootstrapUri = vscode.Uri.joinPath(host.root, "bootstrap.md");
  const bootstrap = await readText(bootstrapUri);
  const name = (await vscode.window.showInputBox({
    prompt: T.newFolderPrompt,
    value: folderNameFromBootstrap(bootstrap),
    validateInput: (v) => (/^[\w.-]+$/.test(v.trim()) ? null : T.newFolderInvalid),
  }))?.trim();
  if (!name) return;
  const dir = vscode.Uri.joinPath(host.root, name);
  try {
    if ((await vscode.workspace.fs.readDirectory(dir)).length) {
      void vscode.window.showWarningMessage(T.newFolderExists.replace("{name}", name));
      return;
    }
  } catch {
    // non esiste: la creiamo
  }
  await vscode.workspace.fs.createDirectory(dir);
  if (bootstrap !== null) await vscode.workspace.fs.rename(bootstrapUri, vscode.Uri.joinPath(dir, "bootstrap.md"));
  await vscode.commands.executeCommand("vscode.openFolder", dir, { forceNewWindow: false });
}

/** In un contenitore di progetti: apre quello scelto. */
export async function openProject(host: ProjectHost): Promise<void> {
  if (!host.root || !host.folder.projects.length) return;
  const pick = await vscode.window.showQuickPick(host.folder.projects, { placeHolder: VIEW_TEXT[host.lang].pickProject });
  if (pick) await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.joinPath(host.root, pick), { forceNewWindow: false });
}

/** Scrive bootstrap.md (dalla procedura guidata o la traccia) e lo apre. Non sovrascrive senza chiedere. */
export async function writeBootstrap(host: ProjectHost, content: string, level: string | null, guide = false): Promise<void> {
  const N = NOTICE_TEXT[host.lang];
  if (!host.root) {
    void vscode.window.showWarningMessage(N.openFolderFirst);
    return;
  }
  const uri = vscode.Uri.joinPath(host.root, "bootstrap.md");
  const existing = await readText(uri);
  if (existing?.trim()) {
    if (guide) return void vscode.window.showTextDocument(uri);
    const ok = await vscode.window.showWarningMessage(N.bootstrapExists, { modal: true }, N.replace);
    if (ok !== N.replace) return;
  }
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(content));
  if (level && (LEVELS as readonly string[]).includes(level)) {
    if (host.planner) await host.planner.setLevel(level as Level);
    else await vscode.workspace.getConfiguration("pebble").update("experienceLevel", level as Level, vscode.ConfigurationTarget.Global);
  }
  await vscode.window.showTextDocument(uri, { preview: false });
  void vscode.window.showInformationMessage(guide ? N.bootstrapGuideWritten : N.bootstrapWritten);
  await host.refresh();
}
