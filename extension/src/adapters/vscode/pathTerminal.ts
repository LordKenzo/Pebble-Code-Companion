/**
 * "Esegui nel terminale" del pannello Percorso (ROADMAP passo 26): lancia un comando citato in un compito.
 */
import * as vscode from "vscode";
import { taskCommands } from "../../core/commands";
import { NOTICE_TEXT, type Lang } from "../../core/i18n";
import { parsePath } from "../../core/path";
import { shellIntegrationOf } from "./pathWebview";

/** Quello che questa azione legge e fa fare alla vista. */
export interface TerminalHost {
  readonly root: vscode.Uri | undefined;
  readonly lang: Lang;
  readonly text: string | null;
  schedule(runTests: boolean, delayMs: number): void;
  track(d: vscode.Disposable): void;
}

/**
 * Lancia un comando citato in un compito, nella cartella del progetto, in un terminale visibile.
 * Solo comandi che stanno davvero nel percorso (la pagina potrebbe mandare altro) e solo in una cartella attendibile.
 */
export async function runCommand(host: TerminalHost, cmd: string): Promise<void> {
  if (!host.root) return;
  const N = NOTICE_TEXT[host.lang];
  const known = parsePath(host.text ?? "").tasks.some((t) => taskCommands(t.todo).includes(cmd));
  if (!known) return;
  if (!vscode.workspace.isTrusted) return void vscode.window.showWarningMessage(N.runRestricted);
  const name = "Pebble";
  const terminal = vscode.window.terminals.find((t) => t.name === name && t.exitStatus === undefined) ?? vscode.window.createTerminal({ name, cwd: host.root });
  terminal.show(true);
  // Con la shell integration si sa quando il comando finisce (npm install può metterci un minuto): lì si ricontrolla.
  const si = terminal.shellIntegration ?? (await shellIntegrationOf(terminal, 3000));
  if (!si) {
    terminal.sendText(cmd, true);
    host.schedule(false, 4000);
    return;
  }
  const execution = si.executeCommand(cmd);
  const sub = vscode.window.onDidEndTerminalShellExecution((e) => {
    if (e.execution !== execution) return;
    sub.dispose();
    host.schedule(false, 300);
  });
  host.track(sub);
}
