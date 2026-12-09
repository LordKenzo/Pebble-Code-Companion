/**
 * Un `vscode` finto, quanto basta per provare gli adapter senza VS Code (ROADMAP passo 27).
 * Va importato prima dell'adapter: aggancia `require("vscode")` e restituisce questo oggetto.
 * Lo stato è modificabile dai test (`state`); `resetFake()` lo riporta all'inizio.
 */
import * as fs from "node:fs";
import * as path from "node:path";

export class FakeUri {
  constructor(
    readonly scheme: string,
    readonly fsPath: string,
  ) {}
  get path(): string {
    return this.fsPath.replace(/\\/g, "/");
  }
  toString(): string {
    return `${this.scheme}://${this.path}`;
  }
  static file(p: string): FakeUri {
    return new FakeUri("file", p);
  }
  static joinPath(base: FakeUri, ...segments: string[]): FakeUri {
    return new FakeUri(base.scheme, path.join(base.fsPath, ...segments));
  }
}

export const state = {
  isTrusted: true,
  /** La cartella di lavoro: tutto ciò che sta sotto appartiene al workspace. */
  root: "",
  /** Impostazioni di `pebble.*`, per nome senza prefisso. */
  config: {} as Record<string, unknown>,
  textDocuments: [] as unknown[],
};

export function resetFake(): void {
  state.isTrusted = true;
  state.root = "";
  state.config = {};
  state.textDocuments = [];
}

export const fake = {
  Uri: FakeUri,
  DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2, Hint: 3 },
  languages: { getDiagnostics: () => [] as unknown[] },
  workspace: {
    get isTrusted() {
      return state.isTrusted;
    },
    get textDocuments() {
      return state.textDocuments;
    },
    fs: {
      readFile: async (uri: FakeUri) => fs.promises.readFile(uri.fsPath),
      stat: async (uri: FakeUri) => fs.promises.stat(uri.fsPath),
    },
    getConfiguration: (_section?: string) => ({
      get: <T>(key: string, fallback?: T): T | undefined => (key in state.config ? (state.config[key] as T) : fallback),
    }),
    getWorkspaceFolder: (uri: FakeUri) => {
      if (!state.root) return undefined;
      const rel = path.relative(state.root, uri.fsPath);
      return rel.startsWith("..") || path.isAbsolute(rel) ? undefined : { uri: FakeUri.file(state.root) };
    },
    asRelativePath: (uri: FakeUri, _includeFolder?: boolean) => {
      const rel = state.root ? path.relative(state.root, uri.fsPath) : uri.fsPath;
      return rel.replace(/\\/g, "/");
    },
  },
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const Module = require("node:module") as { _load: (request: string, ...rest: unknown[]) => unknown };
const originalLoad = Module._load;
Module._load = function (this: unknown, request: string, ...rest: unknown[]): unknown {
  if (request === "vscode") return fake;
  return originalLoad.call(this, request, ...rest);
};
