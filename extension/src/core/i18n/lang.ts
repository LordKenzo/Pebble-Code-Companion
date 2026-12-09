/**
 * Pebble multilingua (ADR-012): oggi italiano e inglese, scelti con pebble.language.
 * Ogni catalogo ha la stessa forma per tutte le lingue: TypeScript segnala una frase mancante.
 * Per aggiungere una lingua: un valore in LANGS e una voce in ogni catalogo.
 */
export const LANGS = ["it", "en"] as const;
export type Lang = (typeof LANGS)[number];

/** "auto" segue la lingua dell'interfaccia di VS Code; tutto ciò che non è italiano diventa inglese. */
export function resolveLang(setting: string | undefined, uiLanguage: string): Lang {
  if (setting && (LANGS as readonly string[]).includes(setting)) return setting as Lang;
  return uiLanguage.toLowerCase().startsWith("it") ? "it" : "en";
}

export const q = (xs: readonly string[]) => xs.map((x) => `"${x}"`).join(", ");

// ---------- percorso: motivi, condizioni spiegate (core/path) ----------

/** Riga per i messaggi al modello: in quale lingua scrivere ogni testo, anche i campi dello schema. */
export const languageLine = (lang: Lang) =>
  `LANGUAGE: ${lang} — write in ${lang === "it" ? "Italian" : "English"} every text, schema fields included; only if the developer's own message is in another language, answer them in that language (project files stay in ${lang === "it" ? "Italian" : "English"}).`;

// ---------- la vista Percorso (media/path.js) ----------
// Stringhe con segnaposto {nome}: la webview riceve dati, non funzioni. Possono contenere HTML fidato.
