import * as vscode from "vscode";

/** Il testo di un file: quello che si vede nell'editor se è aperto (anche non salvato), altrimenti quello su disco; null se non si legge. */
export async function readText(uri: vscode.Uri): Promise<string | null> {
  const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
  if (open) return open.getText();
  try {
    return new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
  } catch {
    return null;
  }
}
