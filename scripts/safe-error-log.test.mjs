import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const marker = "SYNTHETIC_SECRET_MUST_NOT_BE_LOGGED";

if (process.argv[2] === "worker") {
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const ApiError = require(resolve(dirname(require.resolve("replicate")), "lib/error.js"));
  const captured = [];
  const output = { error(...args) { captured.push(args); console.error(...args); } };
  function load(relative, extra = "") {
    const source = readFileSync(resolve(root, relative), "utf8") + extra;
    const code = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    vm.runInNewContext(code, {
      exports, console: output, Response,
      require(name) {
        if (name === "@/lib/safe-error-log") return core;
        if (name === "@/lib/replicate/safe-error-log") return safe;
        if (name === "replicate") return class { constructor() { throw new Error("Network forbidden"); } };
        if (name.startsWith("@/")) return { LEGACY_LORA_MODEL_ID: "test/model", NANO_BANANA_MODEL_ID: "test/model" };
        throw new Error("Unexpected import");
      },
    });
    return exports;
  }
  const core = load("src/lib/safe-error-log.ts");
  const safe = load("src/lib/replicate/safe-error-log.ts");
  const legacy = load("src/lib/ai/pipeline/legacy-lora.ts", "\nexport { getLatestLegacyLoraVersionId };\n");
  const hybrid = load("src/lib/ai/pipeline/hybrid.ts", "\nexport { getLatestNanoBananaVersionId, getLatestFluxLoraIdentityVersionId };\n");
  const request = new Request(`https://api.replicate.com/test?signature=${marker}`, {
    headers: { Authorization: `Bearer ${marker}` },
  });
  const error = new ApiError(marker, request, new Response(marker, { status: 401 }));
  error.cause = { message: marker, headers: { token: marker }, body: marker, nested: { secret: marker } };
  error.code = marker;
  // Verify that this fixture catches the original raw SDK logging vulnerability.
  assert.ok(require("node:util").format(error).includes(marker));
  const functions = [legacy.getLatestLegacyLoraVersionId, hybrid.getLatestNanoBananaVersionId, hybrid.getLatestFluxLoraIdentityVersionId];
  for (const fn of functions) {
    assert.equal(await fn({ models: { get: async () => { throw error; } } }), null);
  }
  assert.equal(captured.length, 3);
  assert.deepEqual(captured.map(args => args[1].operation), [
    "legacy_lora_model_lookup", "nano_banana_model_lookup", "flux_lora_identity_model_lookup",
  ]);
  for (const fn of functions) {
    assert.equal(await fn({ models: { get: async () => ({ latest_version: { id: "synthetic-version" } }) } }), "synthetic-version");
  }
  assert.equal(captured.length, 3);
  for (const [status, code] of [[401, "AUTHORIZATION_FAILED"], [403, "AUTHORIZATION_FAILED"], [429, "RATE_LIMITED"], [500, "PROVIDER_UNAVAILABLE"], [599, "PROVIDER_UNAVAILABLE"], [422, "REQUEST_REJECTED"]]) {
    safe.logReplicateLookupFailure("legacy_lora_model_lookup", { response: { status }, message: marker });
    assert.equal(captured.at(-1)[1].httpStatus, status);
    assert.equal(captured.at(-1)[1].code, code);
  }
  for (const status of [marker, 99, 600, NaN, 401.5, null, { value: marker }]) {
    safe.logReplicateLookupFailure("legacy_lora_model_lookup", { response: { status }, request });
    assert.equal(captured.at(-1)[1].httpStatus, null);
  }
  const getters = {};
  for (const key of ["message", "stack", "cause", "request", "response", "headers", "body", "code", "url"]) {
    Object.defineProperty(getters, key, { get() { throw new Error("Getter must not execute"); } });
  }
  for (const value of [getters, null, marker, new Error(marker), Object.create(null)]) {
    safe.logReplicateLookupFailure(marker, value);
    assert.equal(captured.at(-1)[1].operation, "unknown_operation");
  }
  for (const args of captured) {
    assert.equal(args.length, 2);
    assert.equal(args[0], "[photogen]");
    assert.deepEqual(Object.keys(args[1]).sort(), ["category", "code", "httpStatus", "operation"]);
    assert.ok(!JSON.stringify(args).includes(marker));
  }
} else {
  test("three real catch paths preserve null fallback and emit only allowlisted fields", () => {
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "worker"], {
      cwd: root, encoding: "utf8", timeout: 15000,
    });
    assert.equal(child.status, 0, "Synthetic worker failed; output withheld");
    assert.equal(child.stdout, "");
    assert.ok(child.stderr.includes("[photogen]"));
    assert.ok(!child.stderr.includes(marker), "Secret marker reached stderr");
    assert.ok(!/Bearer |api\.replicate\.com|signature=/.test(child.stderr));
  });
}
