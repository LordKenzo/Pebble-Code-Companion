import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PROFILE,
  activeProfileId,
  addProfile,
  parseProfiles,
  profileSecretKey,
  profilesFor,
  removeProfile,
  renameProfile,
  uniqueName,
} from "../src/core/keyProfiles";

const D = "Predefinita";

test("il profilo predefinito mantiene il segreto di prima", () => {
  assert.equal(profileSecretKey("anthropic", DEFAULT_PROFILE), "pebble.apiKey.anthropic");
  assert.equal(profileSecretKey("anthropic", "k1"), "pebble.apiKey.anthropic.k1");
});

test("parseProfiles scarta le voci malformate, il predefinito e i doppioni", () => {
  const out = parseProfiles([
    { id: "k1", name: " Cliente X ", provider: "anthropic" },
    { id: "k1", name: "Doppio", provider: "anthropic" },
    { id: "default", name: "Finto", provider: "anthropic" },
    { id: "k2", name: "  ", provider: "anthropic" },
    { id: 3, name: "x", provider: "anthropic" },
    null,
    { id: "k1", name: "Altro provider", provider: "openai" },
  ]);
  assert.deepEqual(out, [
    { id: "k1", name: "Cliente X", provider: "anthropic" },
    { id: "k1", name: "Altro provider", provider: "openai" },
  ]);
  assert.deepEqual(parseProfiles(undefined), []);
  assert.deepEqual(parseProfiles("no"), []);
});

test("uniqueName evita i nomi già usati dallo stesso provider, anche del predefinito", () => {
  const ps = [{ id: "k1", name: "Cliente X", provider: "anthropic" }];
  assert.equal(uniqueName(ps, "anthropic", "cliente x", D), "cliente x 2");
  assert.equal(uniqueName(ps, "openai", "Cliente X", D), "Cliente X");
  assert.equal(uniqueName(ps, "anthropic", "predefinita", D), "predefinita 2");
  assert.equal(uniqueName(ps, "anthropic", "  ", D), "Predefinita 2");
});

test("addProfile dà id nuovi e riusa quelli liberati", () => {
  let ps = addProfile([], "anthropic", "X", D).profiles;
  ps = addProfile(ps, "anthropic", "Y", D).profiles;
  assert.deepEqual(ps.map((p) => p.id), ["k1", "k2"]);
  ps = removeProfile(ps, "anthropic", "k1");
  const { added } = addProfile(ps, "anthropic", "Z", D);
  assert.equal(added.id, "k1");
});

test("renameProfile non si scontra con se stesso ma sì con gli altri", () => {
  const ps = [
    { id: "k1", name: "X", provider: "anthropic" },
    { id: "k2", name: "Y", provider: "anthropic" },
  ];
  assert.equal(renameProfile(ps, "anthropic", "k1", "x", D)[0].name, "x");
  assert.equal(renameProfile(ps, "anthropic", "k1", "Y", D)[0].name, "Y 2");
});

test("activeProfileId torna al predefinito se il profilo scelto non esiste più", () => {
  const ps = [{ id: "k1", name: "X", provider: "anthropic" }];
  assert.equal(activeProfileId(ps, "anthropic", "k1"), "k1");
  assert.equal(activeProfileId(ps, "anthropic", "k9"), DEFAULT_PROFILE);
  assert.equal(activeProfileId(ps, "openai", "k1"), DEFAULT_PROFILE);
  assert.equal(activeProfileId(ps, "anthropic", undefined), DEFAULT_PROFILE);
});

test("profilesFor mette il predefinito per primo", () => {
  const ps = [
    { id: "k1", name: "X", provider: "anthropic" },
    { id: "k1", name: "O", provider: "openai" },
  ];
  assert.deepEqual(profilesFor(ps, "anthropic", D).map((p) => p.name), [D, "X"]);
});
