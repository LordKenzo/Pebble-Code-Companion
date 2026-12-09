/**
 * Il modello che il pannello Percorso disegna (ROADMAP passo 26): dai segnali e dallo stato di `PathView`
 * a un oggetto semplice. Logica pura, senza VS Code: `PathView` raccoglie gli ingredienti e li passa qui.
 */
import { commonUnknowns } from "./bootstrap";
import type { FolderInfo } from "./folder";
import { NOTICE_TEXT, VIEW_TEXT, type Lang } from "./i18n";
import { buildViewModel, parsePath, type PathViewModel, type TaskState } from "./path";
import { clockText, taskKey } from "./pathLogic";
import { nextStep, parseRoadmap } from "./plan";
import type { ParsedTest } from "./tap";

/** Il sentiero d'avvio: bootstrap, piano in .pebble/, primo passo. */
export interface Onboarding {
  bootstrap: boolean;
  /** C'è codice ma non bootstrap: si propone l'adozione (ADR-014). */
  hasCode: boolean;
  /** Che cosa è la cartella: un contenitore di progetti propone una cartella nuova; un dubbio la offre. */
  folder: FolderInfo["kind"];
  projects: string[];
  roadmap: boolean;
  commonUnknowns: string[];
  level: string;
}

export interface CheckInfo {
  /** Nomi dei test trovati nell'ultima esecuzione: servono a spiegare un "test non trovato". */
  names?: string[];
  at?: string;
  running: boolean;
  tests?: number;
  failed?: number;
  error?: string;
  command: string;
}

export type PanelModel = PathViewModel & {
  t: (typeof VIEW_TEXT)[Lang];
  hasFile: boolean;
  check: CheckInfo;
  next: { n: number; title: string } | null;
  planning: boolean;
  roadmapSteps: number | null;
  onboarding: Onboarding;
  offer: { label: string; text: string; accept: string; edit: string; discard: string } | null;
};

export interface PanelInputs {
  text: string | null;
  lang: Lang;
  /** Gli stati dei compiti dall'ultima verifica, per chiave (`taskKey`). */
  states: ReadonlyMap<string, TaskState>;
  /** L'ultima esecuzione dei test, se c'è stata. */
  run: { at: Date; tests: readonly ParsedTest[]; error?: string } | undefined;
  /** Il comando usato davvero nell'ultima esecuzione. */
  lastCommand: string | undefined;
  /** Il comando delle impostazioni, se i test non sono ancora partiti. */
  testCommand: string;
  running: boolean;
  roadmap: string | null;
  hasPlanner: boolean;
  planning: boolean;
  offer: { label: string; text: string; acceptLabel: string } | null;
  onboarding: { hasBootstrap: boolean; hasCode: boolean; folder: FolderInfo; level: string };
}

export function checkInfo(i: Pick<PanelInputs, "run" | "lastCommand" | "testCommand" | "running" | "lang">): CheckInfo {
  const info: CheckInfo = { running: i.running, command: i.lastCommand ?? i.testCommand };
  const run = i.run;
  if (run) {
    info.at = clockText(run.at, i.lang);
    info.tests = run.tests.length;
    info.failed = run.tests.filter((t) => !t.ok).length;
    info.names = run.tests.map((t) => t.name).slice(0, 8);
    if (run.error) info.error = run.error;
  }
  return info;
}

export function buildPanelModel(i: PanelInputs): PanelModel {
  const tasks = i.text === null ? [] : parsePath(i.text).tasks;
  const states = tasks.map((t) => i.states.get(taskKey(t)) ?? ({ status: "unknown", reason: "" } as TaskState));
  const steps = i.roadmap ? parseRoadmap(i.roadmap) : null;
  const next = steps && i.hasPlanner ? nextStep(steps, i.text) : null;
  const N = NOTICE_TEXT[i.lang];
  const usable = i.run && !i.run.error ? i.run.tests : null;
  return {
    ...buildViewModel(tasks, states, i.lang, usable),
    t: VIEW_TEXT[i.lang],
    hasFile: i.text !== null,
    check: checkInfo(i),
    next: next && { n: next.n, title: next.title },
    planning: i.planning,
    roadmapSteps: steps ? steps.length || null : null,
    offer: i.offer && { label: i.offer.label, text: i.offer.text, accept: i.offer.acceptLabel, edit: N.reviewEdit, discard: N.discard },
    onboarding: {
      bootstrap: i.onboarding.hasBootstrap,
      hasCode: i.onboarding.hasCode,
      folder: i.onboarding.folder.kind,
      projects: i.onboarding.folder.projects,
      roadmap: !!i.roadmap?.trim(),
      commonUnknowns: commonUnknowns(i.lang),
      level: i.onboarding.level,
    },
  };
}
