import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const root = new URL("../", import.meta.url);
const marker = "SYNTHETIC_PRIVATE_VALUE\nFORGED_LOG_LINE";
if (process.argv[2] === "worker") {
  const require = createRequire(import.meta.url), ts = require("typescript"), records = [];
  const output = Object.fromEntries(["error", "warn", "info"].map(level => [level, (...args) => {
    records.push(args[1]); console[level](...args);
  }]));
  function load(path, sink = output) {
    const exports = {};
    const code = ts.transpileModule(readFileSync(new URL(path, root), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInNewContext(code, { exports, console: sink, Response, require(name) {
      assert.equal(name, "@/lib/safe-error-log"); return safe;
    } });
    return exports;
  }
  const safe = load("src/lib/safe-error-log.ts"), generation = load("src/lib/ai/generation-log.ts");
  const dangerous = { message: marker, stack: marker, cause: { secret: marker }, details: marker, hint: marker,
    request: { url: marker, headers: { authorization: marker }, body: marker }, response: { status: 401, body: marker }, code: marker };
  safe.logSafeError("training_request", dangerous);
  assert.equal(records.at(-1).httpStatus, 401);
  assert.equal(records.at(-1).code, "AUTHORIZATION_FAILED");
  safe.logSafeError("photoshoot_create", { status: 409, code: "23505", details: marker, hint: marker });
  assert.equal(records.at(-1).code, "23505");
  safe.logSafeError("direct_upload", { $metadata: { httpStatusCode: 503, headers: marker }, cause: dangerous });
  assert.equal(records.at(-1).httpStatus, 503);
  assert.equal(records.at(-1).code, "PROVIDER_UNAVAILABLE");
  for (const httpStatus of [100, 200, 399, 599]) {
    safe.logSafeError("direct_upload", { status: httpStatus });
    assert.equal(records.at(-1).httpStatus, httpStatus);
  }
  const getters = {};
  for (const key of ["response", "$metadata", "status", "message", "stack", "cause", "code"]) {
    Object.defineProperty(getters, key, { get() { throw new Error("Unsafe getter executed"); } });
  }
  const revoked = Proxy.revocable({}, {}); revoked.revoke();
  const errors = [null, undefined, marker, 7, dangerous, [dangerous, { reason: dangerous }], getters, revoked.proxy];
  for (const error of errors) {
    assert.doesNotThrow(() => safe.logSafeError("persona_storage_cleanup", error, "warn"));
    assert.doesNotThrow(() => generation.getClaimErrorCode(error));
    assert.doesNotThrow(() => generation.getProviderErrorCode(error));
  }
  safe.logSafeError("persona_storage_cleanup", errors, "warn", undefined, { count: 2, id: marker });
  assert.equal(records.at(-1).count, 2);
  for (const count of [-1, NaN, Infinity, 1.5, marker, Number.MAX_SAFE_INTEGER + 1]) {
    safe.logSafeError("persona_storage_cleanup", undefined, "warn", undefined, { count });
    assert.equal("count" in records.at(-1), false);
  }
  generation.logGenerationEvent("info", "prediction_created", "prediction", marker, "PROVIDER_ERROR");
  assert.equal(records.at(-1).operation, "prediction_created");
  assert.equal(records.at(-1).code, "PROVIDER_ERROR");
  generation.logGenerationEvent(marker, marker, marker, marker, marker);
  assert.equal(records.at(-1).operation, "unknown_operation");
  assert.equal(records.at(-1).code, "OPERATION_FAILED");
  for (const r of records) {
    assert.ok(Object.keys(r).every(k => ["operation", "category", "httpStatus", "code", "count"].includes(k)));
    assert.ok(!JSON.stringify(r).includes("SYNTHETIC_PRIVATE_VALUE"));
  }
  const broken = load("src/lib/safe-error-log.ts", { error() { throw new Error("Sink unavailable"); } });
  assert.doesNotThrow(() => broken.logSafeError("training_request", dangerous));
} else {
  test("Replicate, Supabase, S3, nested errors, hostile strings and unexpected shapes cannot leak or throw", () => {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "worker"], {
      encoding: "utf8", timeout: 15000,
    });
    assert.equal(r.status, 0, "Worker failed; output withheld");
    assert.ok(r.stdout.includes("prediction_created"));
    assert.ok(r.stderr.includes("[photogen]"));
    assert.ok(!/SYNTHETIC_PRIVATE_VALUE|FORGED_LOG_LINE|authorization:|Bearer |photoshoot_id/.test(r.stdout + r.stderr));
  });
}
