/**
 * Che cosa non lascia mai la macchina (ROADMAP passo 25). Logica pura sui percorsi relativi:
 * segreti noti (.env, chiavi, certificati, credenziali) più i pattern dell'utente (`pebble.exclude`).
 * I file ignorati da git li decide l'adapter, che ha accesso a git; qui non c'è nessun import di `vscode`.
 */

/** Segreti che nessun aiuto richiede di vedere. Stile .gitignore: senza `/` vale per il nome del file a qualsiasi profondità. */
export const DEFAULT_EXCLUDES: readonly string[] = [
  ".env",
  ".env.*",
  "*.env",
  "*.pem",
  "*.key",
  "*.p12",
  "*.pfx",
  "*.jks",
  "*.keystore",
  "*.crt",
  "*.cer",
  "id_rsa*",
  "id_ed25519*",
  "id_ecdsa*",
  ".npmrc",
  ".netrc",
  ".pypirc",
  "credentials.json",
  "credentials",
  "secrets.*",
  "*.secret",
  "*.secrets",
  "**/.aws/**",
  "**/.ssh/**",
];

/** Modelli di configurazione senza valori veri: si possono leggere. */
const SAFE_TEMPLATES = /^\.env\.(example|sample|template|dist|defaults?)$/i;

function escapeRe(s: string): string {
  return s.replace(/[.+^${}()|[\]\\]/g, "\\$&");
}

/** Un glob in stile gitignore, ridotto a quello che serve: `**`, `*`, `?` e `/` iniziale o finale. */
export function globToRegExp(pattern: string): RegExp | null {
  let p = pattern.trim().replace(/\\/g, "/");
  if (!p || p.startsWith("#")) return null;
  const anchored = p.startsWith("/") || p.replace(/\/$/, "").includes("/");
  const dirOnly = p.endsWith("/");
  p = p.replace(/^\/+/, "").replace(/\/+$/, "");
  if (!p) return null;
  let body = "";
  for (let i = 0; i < p.length; i++) {
    const c = p[i]!;
    if (c === "*") {
      if (p[i + 1] === "*") {
        i++;
        if (p[i + 1] === "/") {
          i++;
          body += "(?:.*/)?";
        } else body += ".*";
      } else body += "[^/]*";
    } else if (c === "?") body += "[^/]";
    else body += escapeRe(c);
  }
  const head = anchored ? "^" : "(?:^|/)";
  const tail = dirOnly ? "/.*$" : "(?:/.*)?$";
  return new RegExp(head + body + tail, "i");
}

function normalize(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

/**
 * Il file non va mandato al modello? `extra` sono i pattern di `pebble.exclude`;
 * un modello come `.env.example` resta leggibile, a meno che l'utente non lo escluda a mano.
 */
export function isExcluded(path: string, extra: readonly string[] = []): boolean {
  const p = normalize(path);
  if (!p) return false;
  const base = p.slice(p.lastIndexOf("/") + 1);
  const userHit = extra.some((g) => globToRegExp(g)?.test(p));
  if (userHit) return true;
  if (SAFE_TEMPLATES.test(base)) return false;
  return DEFAULT_EXCLUDES.some((g) => globToRegExp(g)?.test(p));
}

/** I percorsi che passano il filtro: serve a chi manda un elenco di file. */
export function allowedPaths<T extends { path: string }>(files: readonly T[], extra: readonly string[] = []): T[] {
  return files.filter((f) => !isExcluded(f.path, extra));
}

/** Il pattern dell'utente è valido? (una riga vuota o un commento non lo è: si ignora senza errore). */
export function cleanPatterns(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter((x) => x && !x.startsWith("#"));
}
