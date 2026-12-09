import { EXT_TEXT, type Lang } from "./i18n";
import type { Review } from "./model";

export const MAX_CODE_LINES = 3;

/** Zona A del prompt: configurazione e comandi, che Pebble può dare completi. */
const CONFIG_LANGS = new Set([
  "json", "jsonc", "json5", "yaml", "yml", "toml", "ini", "env", "properties",
  "dockerfile", "gitignore", "ignore", "editorconfig",
]);
const SHELL_LANGS = new Set(["sh", "bash", "zsh", "shell", "console", "terminal", "powershell", "ps1"]);
/** Blocchi senza linguaggio o di testo: passano se sono un albero di cartelle, non se sembrano codice. */
const PLAIN_LANGS = new Set(["", "text", "txt", "tree", "plaintext"]);
const PLAIN_CODE: readonly RegExp[] = [
  /[;{}]\s*$/,
  /=>|\b(?:function|return|const|let|import|def|class)\b/,
  /^\s*(?:if|for|while|elif|else|try|except|finally|switch|case)\b.*[:{(]\s*$/,
  /^\s*[A-Za-z_$][\w$.[\]]*\s+(?:[-+*/%|&]?=)\s+\S/,
];
const looksLikeCode = (line: string): boolean => PLAIN_CODE.some((re) => re.test(line));
/** Un blocco di configurazione che contiene codice (funzioni, frecce, assegnazioni) non è configurazione. */
const CONFIG_CODE = /=>|\b(?:function|def|class)\s+[\w$]+\s*[({:]|\breturn\b[^"'\n]*;|\b(?:const|let|var)\s+[\w$]+\s*=/;

const SRC_EXT = "(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|swift|rb|php|cs|c|cpp|h|sh)";
/** Un comando che scrive o esegue codice, o uno script con il suo flusso, è logica travestita da shell. */
const SHELL_SMUGGLING: readonly RegExp[] = [
  /<</,
  /\b(?:node|nodejs|bun|tsx|ts-node)\s+(?:--?[\w-]+\s+)*(?:-e|-p|--eval|--print)\b/,
  /\bdeno\s+eval\b/,
  /\b(?:python[\d.]*|py)\s+(?:-[A-Za-z]\s+)*-[A-Za-z]*c\b/,
  /\b(?:perl|ruby|lua)\s+(?:-[A-Za-z]+\s+)*-[A-Za-z]*e\b/,
  /\bphp\s+(?:-[A-Za-z]+\s+)*-r\b/,
  /\b(?:ba|z|da|k)?sh\s+(?:-[A-Za-z]+\s+)*-[A-Za-z]*c\b/,
  /\b(?:pwsh|powershell)(?:\.exe)?\s[^\n]*-(?:c|command|encodedcommand)\b/i,
  /(?:^|[;&|\s])eval\s+["'$(]/m,
  /\bbase64\s+(?:-d|--decode)\b/,
  new RegExp(String.raw`\b(?:echo|printf|cat)\b[^\n|]*>{1,2}\s*["']?[^\s"'>|]+\.${SRC_EXT}\b`, "i"),
  new RegExp(String.raw`\btee\b[^\n]*\.${SRC_EXT}\b`, "i"),
  new RegExp(String.raw`\b(?:sed\s+(?:-[A-Za-z]*i\b|--in-place)|perl\s+-[A-Za-z]*i\b)[^\n]*\.${SRC_EXT}\b`, "i"),
  /^\s*(?:fi|done|esac)\s*;?\s*$/m,
  /^\s*(?:function\s+\w+|\w+\s*\(\)\s*\{)/m,
  /;\s*(?:then|do)\b/,
];
/** Un comando lunghissimo su una riga nasconde logica meglio di quanto la mostri. */
const MAX_SHELL_LINE = 200;

function shellSmuggles(body: string): boolean {
  if (SHELL_SMUGGLING.some((re) => re.test(body))) return true;
  return body.split("\n").some((l) => !l.trim().startsWith("#") && l.length > MAX_SHELL_LINE);
}

/** Zona B: un blocco di sole dichiarazioni (firme, tipi, scheletro di classe) può arrivare a queste righe. */
export const MAX_SIGNATURE_LINES = 20;
const DECL_LANGS = new Set(["ts", "typescript", "tsx", "mts", "cts"]);
/** Segni di un corpo o di un'istruzione: se una riga ne contiene uno, il blocco non è solo dichiarazioni. */
const STATEMENT = [
  /\breturn\b/, /\b(if|for|while|switch|catch)\s*\(/, /\b(await|throw|yield)\b/, /\bnew\s+[A-Za-z_]/, /\bconsole\./,
  /(?<!\bdeclare\s)\b(const|let|var)\s+[\w{[]/, /=>\s*\{/, /\)\s*(:\s*[^=;]+)?\{\s*[^}\s]/, /\)\s*(:\s*[^=;]+)?\{\s*$/,
  /^\s*(?:(?:private|public|protected|readonly|static)\s+)*[\w.]+\s*=(?![=>])/,
  /\b(?:else|finally)\b/, /\b(?:try|do)\s*\{/,
  /(?:[-+*/%^]|\|\||&&|\?\?)=(?!=)/,
  /\w(?:\+\+|--)(?:[\s;)]|$)|(?:^|[\s(])(?:\+\+|--)[\w$]/,
  /=>\s*[\w$.]+\s*\(/, /=>\s*[\w$.]+\s+[-+*/%]\s/,
];
/** Una riga che è solo una chiamata (`foo(bar);`) è un'istruzione; una firma con parametri tipati no. */
const CALL_STATEMENT = /^\s*(?:await\s+)?(?!constructor\b)[\w$.?]+\(.*\)\s*;?\s*$/;
const TYPED_PARAM = /\(\s*(?:\.\.\.)?[\w$]+\??\s*:/;

const isStatement = (line: string): boolean => STATEMENT.some((re) => re.test(line)) || (CALL_STATEMENT.test(line) && !TYPED_PARAM.test(line));

/** Toglie il commento `//` di fine riga, ma non uno dentro una stringa (`"//"`). */
function stripComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "/" && line[i + 1] === "/") return line.slice(0, i);
  }
  return line;
}

/** true se il blocco TypeScript contiene solo dichiarazioni, senza corpi né istruzioni. */
export function isSignatureOnly(lang: string, body: string): boolean {
  const l = lang.trim().toLowerCase().split(/\s+/)[0] ?? "";
  if (!DECL_LANGS.has(l)) return false;
  const lines = body.split("\n").map(stripComment).filter((line) => line.trim());
  return lines.length <= MAX_SIGNATURE_LINES && !lines.some(isStatement);
}

/** true se il blocco è contenuto di zona A, un albero o sole dichiarazioni (zona B) e quindi non va limitato. */
export function isAllowedLongBlock(lang: string, body: string): boolean {
  const l = lang.trim().toLowerCase().split(/\s+/)[0] ?? "";
  if (CONFIG_LANGS.has(l)) return !body.split("\n").some((line) => CONFIG_CODE.test(line));
  if (isSignatureOnly(lang, body)) return true;
  if (SHELL_LANGS.has(l)) return !shellSmuggles(body);
  if (PLAIN_LANGS.has(l)) return !body.split("\n").some(looksLikeCode);
  return false;
}

// ---------- cosa è un blocco di codice ----------

/** Segnaposto per i blocchi ammessi: le fasi successive non li rileggono. */
const HOLD = "\u0000";
const FENCED = /(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)\1/g;
/** Un fence mai chiuso (risposta tagliata): il blocco arriva fino in fondo. */
const UNCLOSED = /(^|\n)( {0,3})(`{3,}|~{3,})([^\n`]*)\n([\s\S]*)$/;
const HTML_PRE = /<pre\b([^>]*)>([\s\S]*?)<\/pre>/gi;
const HTML_CODE = /<code\b([^>]*)>([\s\S]*?)<\/code>/gi;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
/** Righe che sembrano codice anche senza recinto: istruzioni, dichiarazioni, parentesi graffe. */
const BARE_CODE = /[;{}]\s*$|=>|^\s*(?:export\s+)?(?:const|let|var|function|class|import|def|return)\b|^\s*(?:if|for|while)\s*\(/;
const isIndented = (l: string): boolean => /^(?: {4}|\t)\S/.test(l) && !LIST_ITEM.test(l) && !l.includes(HOLD);
const isBare = (l: string): boolean => BARE_CODE.test(l) && !LIST_ITEM.test(l) && !l.includes(HOLD);

function htmlText(inner: string): string {
  return inner.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

/** Dove finisce la serie di righe che soddisfano `pred` (le righe vuote non la interrompono). */
function runOf(lines: string[], start: number, pred: (l: string) => boolean): { last: number; count: number } {
  let last = start;
  let count = 0;
  for (let j = start; j < lines.length; j++) {
    const line = lines[j]!;
    if (!line.trim()) continue;
    if (!pred(line)) break;
    last = j;
    count++;
  }
  return { last, count };
}

/** Codice senza recinto: righe rientrate di 4 spazi o righe che finiscono con `;` e `{`, più di MAX_CODE_LINES di fila. */
function stripUnfenced(text: string, notice: string): { text: string; removed: number } {
  const lines = text.split("\n");
  const out: string[] = [];
  let removed = 0;
  let i = 0;
  while (i < lines.length) {
    let end = -1;
    if (isIndented(lines[i]!)) {
      const r = runOf(lines, i, isIndented);
      if (r.count > MAX_CODE_LINES && !isAllowedLongBlock("", lines.slice(i, r.last + 1).join("\n"))) end = r.last;
    }
    if (end < 0 && isBare(lines[i]!)) {
      const r = runOf(lines, i, isBare);
      if (r.count > MAX_CODE_LINES) end = r.last;
    }
    if (end >= 0) {
      removed++;
      out.push(notice);
      i = end + 1;
    } else {
      out.push(lines[i]!);
      i++;
    }
  }
  return { text: out.join("\n"), removed };
}

/**
 * Secondo livello del vincolo "niente codice" (ADR-003), allineato alle zone del prompt v0.4.
 * Rimuove i blocchi con più di MAX_CODE_LINES righe non vuote, tranne configurazione,
 * comandi da terminale, alberi di cartelle e blocchi di sole dichiarazioni (fino a MAX_SIGNATURE_LINES).
 * Riconosce i blocchi con ``` o ~~~ (anche non chiusi), i <pre> HTML, il codice rientrato e quello senza recinto.
 */
export function stripLongCode(text: string, lang: Lang = "it"): { text: string; removed: number } {
  const NOTICE = EXT_TEXT[lang].codeRemoved;
  let removed = 0;
  const kept: string[] = [];
  const judge = (info: string, body: string, whole: string): string => {
    const lines = body.split("\n").filter((l) => l.trim()).length;
    if (lines <= MAX_CODE_LINES || isAllowedLongBlock(info, body)) {
      kept.push(whole);
      return `${HOLD}${kept.length - 1}${HOLD}`;
    }
    removed++;
    return NOTICE;
  };
  const fenced = text
    .replace(/\u0000/g, "")
    .replace(FENCED, (whole, _fence: string, info: string, body: string) => judge(info, body, whole))
    .replace(UNCLOSED, (whole, head: string, _indent: string, _fence: string, info: string, body: string) => head + judge(info, body, whole.slice(head.length)))
    .replace(HTML_PRE, (whole, _attrs: string, inner: string) => judge(/language-([\w+-]+)/.exec(whole)?.[1] ?? "", htmlText(inner), whole))
    .replace(HTML_CODE, (whole, _attrs: string, inner: string) => {
      const body = htmlText(inner);
      return body.includes("\n") ? judge(/language-([\w+-]+)/.exec(whole)?.[1] ?? "", body, whole) : whole;
    });
  const loose = stripUnfenced(fenced, NOTICE);
  removed += loose.removed;
  const restored = loose.text.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => kept[Number(i)] ?? "");
  return { text: restored, removed };
}

/** Applica il filtro a tutti i testi della review e la limita a 3 note. */
export function applyPolicy(review: Review, lang: Lang = "it"): { review: Review; violations: number } {
  let violations = 0;
  const clean = (s: string) => {
    const r = stripLongCode(s, lang);
    violations += r.removed;
    return r.text;
  };
  const cleanOrNull = (s: string | null) => (s === null ? null : clean(s));

  const notes = review.notes.slice(0, 3).map((n) => ({
    ...n,
    problem: clean(n.problem),
    why: clean(n.why),
    try: clean(n.try),
  }));
  return {
    review: {
      summary: clean(review.summary),
      notes,
      question: cleanOrNull(review.question),
      adrProposal: cleanOrNull(review.adrProposal),
    },
    violations,
  };
}
