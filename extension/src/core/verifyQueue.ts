/**
 * La coda delle verifiche del percorso (ROADMAP passo 26): mai due verifiche insieme,
 * una richiesta con i test vince su una senza, e le richieste ravvicinate si fondono in una.
 * Logica pura: i timer si iniettano, così i test non aspettano.
 */
export interface QueueTimers {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

const realTimers: QueueTimers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class VerifyQueue {
  private running = false;
  /** Verifica in coda mentre ne gira un'altra; true = con i test. */
  private pending: boolean | null = null;
  private timer: unknown;
  private queuedRunTests = false;

  /**
   * `run` fa il lavoro. `settled` parte quando la verifica è finita e `running` è già falso
   * (la vista si ridisegna lì), prima di far partire l'eventuale richiesta in coda.
   */
  constructor(
    private readonly run: (withTests: boolean) => Promise<void>,
    private readonly settled: () => Promise<void> | void = () => {},
    private readonly timers: QueueTimers = realTimers,
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  /** Una verifica tra `delayMs`. Se ne era già chiesta una, si riparte da capo e i test restano richiesti se lo erano. */
  schedule(runTests: boolean, delayMs: number): void {
    this.queuedRunTests ||= runTests;
    this.timers.clear(this.timer);
    this.timer = this.timers.set(() => {
      const withTests = this.queuedRunTests;
      this.queuedRunTests = false;
      void this.request(withTests).catch(() => {});
    }, delayMs);
  }

  /** Lancia subito, o accoda se ne gira già una. */
  async request(runTests: boolean): Promise<void> {
    if (this.running) {
      this.pending = (this.pending ?? false) || runTests;
      return;
    }
    this.running = true;
    try {
      await this.run(runTests);
    } finally {
      this.running = false;
      try {
        await this.settled();
      } finally {
        if (this.pending !== null) {
          const next = this.pending;
          this.pending = null;
          void this.request(next).catch(() => {});
        }
      }
    }
  }

  dispose(): void {
    this.timers.clear(this.timer);
  }
}
