import { test } from "node:test";
import assert from "node:assert/strict";
import { OfferSlot, type OfferActions } from "../src/core/offerSlot";

function offer(log: string[], name: string, over: Partial<OfferActions> = {}): OfferActions & { name: string } {
  return {
    name,
    diff: async () => void log.push(`${name}:diff`),
    accept: async () => void log.push(`${name}:accept`),
    edit: async () => void log.push(`${name}:edit`),
    ...over,
  };
}

function slot() {
  const log: string[] = [];
  const errors: unknown[] = [];
  const s = new OfferSlot<OfferActions & { name: string }>({ changed: () => log.push("changed"), failed: (e) => errors.push(e) });
  return { s, log, errors };
}

test("una proposta nuova avvisa e resta finché non si risponde", () => {
  const { s, log } = slot();
  assert.equal(s.current, null);
  const o = offer(log, "a");
  s.set(o);
  assert.equal(s.current, o);
  assert.deepEqual(log, ["changed"]);
});

test("accettare svuota lo slot prima di eseguire, e poi esegue", async () => {
  const { s, log } = slot();
  let seen: unknown = "unset";
  s.set(offer(log, "a", { accept: async () => void (seen = s.current) }));
  await s.answer("accept");
  assert.equal(seen, null);
  assert.equal(s.current, null);
  assert.deepEqual(log, ["changed", "changed"]);
});

test("modificare e scartare: edit esegue, discard no", async () => {
  const a = slot();
  a.s.set(offer(a.log, "a"));
  await a.s.answer("edit");
  assert.ok(a.log.includes("a:edit"));
  const b = slot();
  b.s.set(offer(b.log, "b"));
  await b.s.answer("discard");
  assert.equal(b.s.current, null);
  assert.ok(!b.log.some((l) => l.startsWith("b:")));
});

test("il diff non decide: la proposta resta", async () => {
  const { s, log } = slot();
  const o = offer(log, "a");
  s.set(o);
  await s.answer("diff");
  assert.equal(s.current, o);
  assert.ok(log.includes("a:diff"));
});

test("un errore in accept va a failed e non lascia la proposta appesa", async () => {
  const { s, log, errors } = slot();
  s.set(offer(log, "a", { accept: async () => Promise.reject(new Error("no")) }));
  await s.answer("accept");
  assert.equal(s.current, null);
  assert.equal(errors.length, 1);
  assert.match(String(errors[0]), /no/);
});

test("senza proposta, rispondere non fa niente", async () => {
  const { s, log, errors } = slot();
  await s.answer("accept");
  assert.deepEqual(log, []);
  assert.deepEqual(errors, []);
});

test("una notifica in ritardo non tocca la proposta nuova né una già decisa", async () => {
  const { s, log } = slot();
  const old = offer(log, "old");
  s.set(old);
  await s.answer("discard", old); // il pannello ha già deciso
  const fresh = offer(log, "fresh");
  s.set(fresh);
  await s.answer("accept", old); // la notifica vecchia si chiude solo adesso
  assert.equal(s.current, fresh);
  assert.ok(!log.includes("old:accept") && !log.includes("fresh:accept"));
  await s.answer("accept", fresh);
  assert.ok(log.includes("fresh:accept"));
});
