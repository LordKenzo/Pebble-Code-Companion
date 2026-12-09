/**
 * Profili di chiave API: più chiavi per lo stesso provider, scelte per progetto.
 * Il profilo "default" è implicito e usa la chiave già salvata (nessuna migrazione);
 * gli altri hanno un id proprio e un segreto proprio nel portachiavi.
 */

export const DEFAULT_PROFILE = "default";

export interface KeyProfile {
  id: string;
  name: string;
  provider: string;
}

/** Il nome del segreto nel portachiavi: per "default" resta quello di prima. */
export function profileSecretKey(provider: string, id: string): string {
  return id === DEFAULT_PROFILE ? `pebble.apiKey.${provider}` : `pebble.apiKey.${provider}.${id}`;
}

/** Rilegge l'elenco salvato scartando le voci malformate e gli id doppi. */
export function parseProfiles(raw: unknown): KeyProfile[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: KeyProfile[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { id, name, provider } = r as Record<string, unknown>;
    if (typeof id !== "string" || typeof name !== "string" || typeof provider !== "string") continue;
    if (!id || id === DEFAULT_PROFILE || !name.trim() || !provider || seen.has(`${provider}/${id}`)) continue;
    seen.add(`${provider}/${id}`);
    out.push({ id, name: name.trim(), provider });
  }
  return out;
}

/** Un nome che non coincide con nessun altro dello stesso provider (senza badare alle maiuscole). */
export function uniqueName(profiles: KeyProfile[], provider: string, wanted: string, defaultName: string): string {
  const base = wanted.trim() || defaultName;
  const taken = new Set([defaultName, ...profiles.filter((p) => p.provider === provider).map((p) => p.name)].map((n) => n.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/** Un id libero per un nuovo profilo del provider. */
export function nextId(profiles: KeyProfile[], provider: string): string {
  const used = new Set(profiles.filter((p) => p.provider === provider).map((p) => p.id));
  for (let n = 1; ; n++) if (!used.has(`k${n}`)) return `k${n}`;
}

export function addProfile(profiles: KeyProfile[], provider: string, name: string, defaultName: string): { profiles: KeyProfile[]; added: KeyProfile } {
  const added = { id: nextId(profiles, provider), name: uniqueName(profiles, provider, name, defaultName), provider };
  return { profiles: [...profiles, added], added };
}

export function renameProfile(profiles: KeyProfile[], provider: string, id: string, name: string, defaultName: string): KeyProfile[] {
  const others = profiles.filter((p) => !(p.provider === provider && p.id === id));
  const renamed = uniqueName(others, provider, name, defaultName);
  return profiles.map((p) => (p.provider === provider && p.id === id ? { ...p, name: renamed } : p));
}

export function removeProfile(profiles: KeyProfile[], provider: string, id: string): KeyProfile[] {
  return profiles.filter((p) => !(p.provider === provider && p.id === id));
}

/** Il profilo da usare: quello scelto per il progetto se esiste ancora, altrimenti il predefinito. */
export function activeProfileId(profiles: KeyProfile[], provider: string, chosen: string | undefined): string {
  if (chosen && chosen !== DEFAULT_PROFILE && profiles.some((p) => p.provider === provider && p.id === chosen)) return chosen;
  return DEFAULT_PROFILE;
}

/** Predefinito per primo, poi gli altri nell'ordine in cui sono stati creati. */
export function profilesFor(profiles: KeyProfile[], provider: string, defaultName: string): KeyProfile[] {
  return [{ id: DEFAULT_PROFILE, name: defaultName, provider }, ...profiles.filter((p) => p.provider === provider)];
}
