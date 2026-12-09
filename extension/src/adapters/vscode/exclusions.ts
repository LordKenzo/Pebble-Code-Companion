import { execFile } from "node:child_process";
import * as vscode from "vscode";
import { cleanPatterns, isExcluded } from "../../core/exclude";

/** I pattern di `pebble.exclude` (ROADMAP passo 25), già ripuliti. */
export function userPatterns(): string[] {
  return cleanPatterns(vscode.workspace.getConfiguration("pebble").get<unknown>("exclude", []));
}

/** `git check-ignore -q`: esce con 0 se il file è ignorato; ogni altro esito (1, nessun repo, git assente) vale "non lo so" e non esclude. */
function gitIgnored(uri: vscode.Uri): Promise<boolean> {
  if (!vscode.workspace.isTrusted) return Promise.resolve(false);
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (!folder) return Promise.resolve(false);
  return new Promise((resolve) => {
    execFile("git", ["check-ignore", "-q", "--", uri.fsPath], { cwd: folder.uri.fsPath, timeout: 3000 }, (err) => resolve(!err));
  });
}

/**
 * Il file va trattenuto, cioè non mandato al modello? Sì se è un segreto noto, se lo dice `pebble.exclude`
 * o se git lo ignora. Vale solo per i file veri su disco: un documento senza titolo non ha niente da nascondere.
 */
export async function isWithheld(uri: vscode.Uri): Promise<boolean> {
  if (uri.scheme !== "file") return false;
  if (isExcluded(vscode.workspace.asRelativePath(uri, false), userPatterns())) return true;
  return gitIgnored(uri);
}
