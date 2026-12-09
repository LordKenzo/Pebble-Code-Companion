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
  static from(parts: { scheme: string; path: string }): FakeUri {
    return new FakeUri(parts.scheme, parts.path);
  }
}

export const state = {
  isTrusted: true,
  /** La cartella di lavoro: tutto ciò che sta sotto appartiene al workspace. */
  root: "",
  /** Impostazioni di `pebble.*`, per nome senza prefisso. */
  config: {} as Record<string, unknown>,
  textDocuments: [] as unknown[],
  /** L'editor attivo, se c'è (`{ document }`). */
  activeEditor: undefined as unknown,
  /** Comandi lanciati con `executeCommand`. */
  commands: [] as string[],
  /** Risposta alla finestra di conferma (undefined = annullata). */
  warningAnswer: undefined as string | undefined,
  /** File aperti con `showTextDocument`. */
  shown: [] as string[],
};

export function resetFake(): void {
  state.isTrusted = true;
  state.root = "";
  state.config = {};
  state.textDocuments = [];
  state.activeEditor = undefined;
  state.commands = [];
  state.warningAnswer = undefined;
  state.shown = [];
}

export class FakeEmitter<T> {
  private listeners: ((e: T) => void)[] = [];
  event = (l: (e: T) => void) => {
    this.listeners.push(l);
    return { dispose: () => undefined };
  };
  fire(e: T): void {
    for (const l of this.listeners) l(e);
  }
}

export const fake = {
  Uri: FakeUri,
  DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2, Hint: 3 },
  FileType: { File: 1, Directory: 2 },
  EventEmitter: FakeEmitter,
  commands: {
    executeCommand: async (id: string) => {
      state.commands.push(id);
    },
  },
  window: {
    get activeTextEditor() {
      return state.activeEditor;
    },
    showWarningMessage: async (..._args: unknown[]) => state.warningAnswer,
    showTextDocument: async (uri: FakeUri) => {
      state.shown.push(uri.fsPath);
    },
  },
  languages: { getDiagnostics: () => [] as unknown[] },
  workspace: {
    get isTrusted() {
      return state.isTrusted;
    },
    get textDocuments() {
      return state.textDocuments;
    },
    get workspaceFolders() {
      return state.root ? [{ uri: FakeUri.file(state.root) }] : undefined;
    },
    fs: {
      writeFile: async (uri: FakeUri, data: Uint8Array) => {
        await fs.promises.mkdir(path.dirname(uri.fsPath), { recursive: true });
        await fs.promises.writeFile(uri.fsPath, data);
      },
      readDirectory: async (uri: FakeUri) =>
        (await fs.promises.readdir(uri.fsPath, { withFileTypes: true })).map((e) => [e.name, e.isFile() ? 1 : 2] as [string, number]),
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
  if (request === "marked") return originalLoad.call(this, path.join(__dirname, "markedStub"), ...rest);
  return originalLoad.call(this, request, ...rest);
};
