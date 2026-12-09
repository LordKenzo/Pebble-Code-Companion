import { test } from "node:test";
import assert from "node:assert/strict";
import { VerifyQueue, type QueueTimers } from "../src/core/verifyQueue";

/** Timer finti: nulla parte finché il test non chiama `fire()`. */
function fakeTimers() {
  const slots: { fn: () => void; ms: number; cancelled: boolean }[] = [];
  const timers: QueueTimers = {
    set: (fn, ms) => {
      const slot = { fn, ms, cancelled: false };
      slots.push(slot);
      return slot;
    },
    clear: (h) => {
      if (h) (h as { cancelled: boolean }).cancelled = true;
    },
  };
  return {
    timers,
    live: () => slots.filter((s) => !s.cancelled),
    fire: () => slots.filter((s) => !s.cancelled).forEach((s) => ((s.cancelled = true), s.fn())),
  };
}

const tick = () => new Promise<void>((r) => setImmediate(r));

test("richieste ravvicinate: un solo timer vivo, e i test restano richiesti se lo erano", async () => {
  const t = fakeTimers();
  const calls: boolean[] = [];
  const q = new VerifyQueue(async (w) => void calls.push(w), undefined, t.timers);
  q.schedule(true, 900);
  q.schedule(false, 600);
  assert.equal(t.live().length, 1);
  assert.equal(t.live()[0]!.ms, 600);
  t.fire();
  await tick();
  assert.deepEqual(calls, [true]);
  // dopo lo scatto la memoria dei test si azzera
  q.schedule(false, 100);
  t.fire();
  await tick();
  assert.deepEqual(calls, [true, false]);
});

test("mai due verifiche insieme: la seconda aspetta e parte dopo", async () => {
  let active = 0;
  let maxActive = 0;
  const calls: boolean[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const q = new VerifyQueue(async (w) => {
    active++;
    maxActive = Math.max(maxActive, active);
    calls.push(w);
    if (calls.length === 1) await gate;
    active--;
  });
  const first = q.request(false);
  assert.equal(q.isRunning, true);
  await q.request(false);
  await q.request(true);
  await q.request(false);
  assert.deepEqual(calls, [false], "finché gira la prima, le altre non partono");
  release();
  await first;
  await tick();
  assert.deepEqual(calls, [false, true], "le tre richieste si fondono in una, con i test");
  assert.equal(maxActive, 1);
  assert.equal(q.isRunning, false);
});

test("una richiesta in coda senza test non diventa una con i test", async () => {
  const calls: boolean[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const q = new VerifyQueue(async (w) => {
    calls.push(w);
    if (calls.length === 1) await gate;
  });
  const first = q.request(true);
  await q.request(false);
  release();
  await first;
  await tick();
  assert.deepEqual(calls, [true, false]);
});

test("settled parte a verifica finita, con running già falso, prima della richiesta in coda", async () => {
  const log: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let q!: VerifyQueue;
  q = new VerifyQueue(
    async (w) => {
      log.push(`run:${w}`);
      if (log.length === 1) await gate;
    },
    () => void log.push(`settled:running=${q.isRunning}`),
  );
  const first = q.request(false);
  await q.request(true);
  release();
  await first;
  await tick();
  assert.deepEqual(log, ["run:false", "settled:running=false", "run:true", "settled:running=false"]);
});

test("se la verifica va in errore la coda si libera e le richieste in attesa partono lo stesso", async () => {
  const calls: boolean[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const q = new VerifyQueue(async (w) => {
    calls.push(w);
    if (calls.length === 1) {
      await gate;
      throw new Error("boom");
    }
  });
  const first = q.request(false);
  await q.request(true);
  release();
  await assert.rejects(first, /boom/);
  await tick();
  assert.equal(q.isRunning, false);
  assert.deepEqual(calls, [false, true]);
});

test("dispose annulla il timer in attesa", async () => {
  const t = fakeTimers();
  const calls: boolean[] = [];
  const q = new VerifyQueue(async (w) => void calls.push(w), undefined, t.timers);
  q.schedule(true, 500);
  q.dispose();
  t.fire();
  await tick();
  assert.deepEqual(calls, []);
});
