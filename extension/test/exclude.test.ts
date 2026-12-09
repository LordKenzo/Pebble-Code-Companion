import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedPaths, cleanPatterns, isExcluded } from "../src/core/exclude";

test(".env e le sue varianti non partono, a qualsiasi profondità", () => {
  for (const p of [".env", ".env.local", ".env.production", "api/.env", "apps/web/.env.development.local", "prod.env"]) {
    assert.equal(isExcluded(p), true, p);
  }
});

test("i modelli di configurazione senza valori restano leggibili", () => {
  for (const p of [".env.example", "api/.env.sample", ".env.template"]) assert.equal(isExcluded(p), false, p);
  // ma se l'utente li esclude a mano, vince l'utente
  assert.equal(isExcluded(".env.example", [".env.example"]), true);
});

test("chiavi, certificati e credenziali", () => {
  for (const p of ["server.pem", "certs/site.key", "id_rsa", "id_rsa.pub", "keystore.jks", "ca.crt", ".npmrc", "config/credentials.json", "secrets.yaml", ".aws/credentials", "home/.ssh/config", "db.secret"]) {
    assert.equal(isExcluded(p), true, p);
  }
});

test("il codice normale non viene escluso per errore", () => {
  for (const p of ["src/env.ts", "src/environment.ts", "src/keys.ts", "src/keyboard.ts", "README.md", "package.json", "src/secretsManager.ts", "test/plates.test.ts", "docs/pem-format.md"]) {
    assert.equal(isExcluded(p), false, p);
  }
});

test("i percorsi Windows e con ./ si normalizzano", () => {
  assert.equal(isExcluded("api\\.env"), true);
  assert.equal(isExcluded("./.env"), true);
  assert.equal(isExcluded("/.env"), true);
});

test("pebble.exclude: nome, cartella, glob con ** e pattern ancorati", () => {
  assert.equal(isExcluded("src/generated/api.ts", ["generated/"]), true);
  assert.equal(isExcluded("src/generated/api.ts", ["src/generated/**"]), true);
  assert.equal(isExcluded("lib/generated/api.ts", ["src/generated/**"]), false);
  assert.equal(isExcluded("a/b/data.sql", ["*.sql"]), true);
  assert.equal(isExcluded("a/b/data.sql.md", ["*.sql"]), false);
  assert.equal(isExcluded("private/notes.md", ["/private"]), true);
  assert.equal(isExcluded("x/private/notes.md", ["/private"]), false);
  assert.equal(isExcluded("src/a/b/c.ts", ["src/**/c.ts"]), true);
  assert.equal(isExcluded("src/c.ts", ["src/**/c.ts"]), true);
});

test("i pattern vuoti, i commenti e i valori strani si ignorano", () => {
  assert.deepEqual(cleanPatterns([" *.sql ", "", "# nota", 3, null, "private/"]), ["*.sql", "private/"]);
  assert.deepEqual(cleanPatterns(undefined), []);
  assert.deepEqual(cleanPatterns("*.sql"), []);
  assert.equal(isExcluded("a.ts", ["", "#x"]), false);
});

test("i caratteri speciali di una regex nei pattern valgono alla lettera", () => {
  assert.equal(isExcluded("a(1).ts", ["a(1).ts"]), true);
  assert.equal(isExcluded("aX1X.ts", ["a(1).ts"]), false);
  assert.equal(isExcluded("a+b.ts", ["a+b.ts"]), true);
});

test("allowedPaths toglie solo i file esclusi e mantiene il resto dell'oggetto", () => {
  const files = [{ path: "src/a.ts", content: "x" }, { path: ".env", content: "KEY=1" }, { path: "cfg/site.pem" }];
  assert.deepEqual(allowedPaths(files), [{ path: "src/a.ts", content: "x" }]);
});
