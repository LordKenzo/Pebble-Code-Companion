/**
 * Il lato webview del pannello Percorso (ROADMAP passo 26): i messaggi che la pagina può mandare,
 * la pagina stessa e l'attesa della shell integration di un terminale.
 */
import * as vscode from "vscode";
import type { BootstrapAnswers } from "../../core/bootstrap";

export type OfferAction = "accept" | "edit" | "discard" | "diff";

export type FromWebview =
  | { type: "ready" }
  | { type: "toggle"; line: number; checked: boolean }
  | { type: "reveal"; line: number }
  | { type: "createExample" }
  | { type: "verify" }
  | { type: "settings" }
  | { type: "planNext" }
  | { type: "scaffold"; path: string; line: number }
  | { type: "bootstrapWizard"; answers: BootstrapAnswers; level: string | null; unknownStack?: boolean }
  | { type: "bootstrapTemplate" }
  | { type: "openBootstrap" }
  | { type: "init" }
  | { type: "adopt" }
  | { type: "newFolder" }
  | { type: "openProject" }
  | { type: "useHere" }
  | { type: "newPath"; kind: "feature" | "bug" }
  | { type: "openMap" }
  | { type: "reviewStep"; n: number }
  | { type: "copy"; text: string }
  | { type: "offer"; how: OfferAction }
  | { type: "runCommand"; cmd: string };

export function html(cspSource: string, css: vscode.Uri, js: vscode.Uri): string {
  const nonce = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource}; style-src ${cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${css}">
</head><body><div id="root" aria-live="polite"></div>
<script nonce="${nonce}" src="${js}"></script>
</body></html>`;
}

/** La shell integration di un terminale appena aperto arriva dopo un attimo; se non arriva, null. */
export function shellIntegrationOf(terminal: vscode.Terminal, timeoutMs: number): Promise<vscode.TerminalShellIntegration | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      sub.dispose();
      resolve(null);
    }, timeoutMs);
    const sub = vscode.window.onDidChangeTerminalShellIntegration((e) => {
      if (e.terminal !== terminal) return;
      clearTimeout(timer);
      sub.dispose();
      resolve(e.shellIntegration);
    });
  });
}
