/**
 * La proposta del modello in attesa di risposta (ROADMAP passo 26): ce n'è una sola alla volta,
 * resta finché lo sviluppatore non sceglie, e a una risposta già data non se ne aggiunge un'altra.
 * Logica pura: il pannello e le notifiche stanno negli adapter.
 */
export type OfferAnswer = "accept" | "edit" | "discard" | "diff";

export interface OfferActions {
  diff(): Promise<void>;
  accept(): Promise<void>;
  edit(): Promise<void>;
}

export class OfferSlot<T extends OfferActions> {
  private offer: T | null = null;

  /** `changed` parte quando la proposta compare o sparisce; `failed` quando accettare o modificare va in errore. */
  constructor(private readonly hooks: { changed: () => void; failed: (err: unknown) => void }) {}

  get current(): T | null {
    return this.offer;
  }

  set(offer: T): void {
    this.offer = offer;
    this.hooks.changed();
  }

  /**
   * Risponde alla proposta. Con `expected` vale solo se è ancora quella: una notifica chiusa in ritardo
   * non deve toccare la proposta nuova, né una già decisa dal pannello.
   */
  async answer(how: OfferAnswer, expected?: T): Promise<void> {
    const offer = this.offer;
    if (!offer || (expected && offer !== expected)) return;
    if (how === "diff") return offer.diff();
    this.offer = null;
    this.hooks.changed();
    try {
      if (how === "accept") await offer.accept();
      else if (how === "edit") await offer.edit();
    } catch (err) {
      this.hooks.failed(err);
    }
  }
}
