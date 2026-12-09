/**
 * Al posto di `marked` nei test: la libreria è solo ESM e il test gira in CommonJS.
 * Non rende il Markdown davvero, basta che il testo passi dentro un paragrafo.
 */
export class Marked {
  constructor(_options?: { gfm?: boolean; breaks?: boolean; renderer?: { html?: (token: { text: string }) => string } }) {}
  parse(text: string, _options?: unknown): string {
    return `<p>${text}</p>`;
  }
}
