const operations = [
  "legacy_lora_model_lookup", "nano_banana_model_lookup", "flux_lora_identity_model_lookup",
  "mvp_generation_request", "training_request", "generation_status_check", "persona_upload_cleanup",
  "direct_upload", "retry_generation", "persona_request", "persona_storage_cleanup",
  "generation_result_count_invalid", "generation_requested_count_invalid", "persona_retention_check",
  "photoshoot_history", "photoshoot_detail", "retry_generation_requested", "photoshoot_create",
  "recovery_prediction_created", "generation_result_validation", "generation_result_persistence",
  "photoshoot_finish", "photoshoot_transition", "mock_payment_confirmation",
  "ai_pipeline_mode_invalid", "generation_count_configuration_invalid",
  "photoshoot_generation_requested", "provider_start_failed", "generation_claim_rejected",
  "photoshoot_loaded", "generation_claim_started", "generation_claim_not_acquired",
  "generation_claim_acquired", "provider_call_started", "prediction_created", "prediction_failed",
  "prediction_succeeded", "result_count_invalid", "result_transition_failed", "generation_completed",
  "webhook_verification_failed", "webhook_received", "webhook_photoshoot_lookup_failed",
  "webhook_prediction_rejected", "provider_prediction_failed", "provider_output_invalid",
  "result_persistence_failed", "generation_result_saved", "webhook_processing_failed",
  "rub_pre_provider_recovery_failed", "rub_pre_provider_recovered", "rub_generation_worker_failed",
] as const;
const codes = [
  "AUTHORIZATION_FAILED", "RATE_LIMITED", "PROVIDER_UNAVAILABLE", "REQUEST_REJECTED",
  "INSUFFICIENT_CRYSTALS", "CLAIM_REJECTED", "CLAIM_ERROR", "PROVIDER_AUTH_ERROR", "PROVIDER_ERROR",
  "WEBHOOK_VERIFICATION_ERROR", "WEBHOOK_ERROR", "PHOTOSHOOT_NOT_FOUND", "PREDICTION_NOT_ASSOCIATED",
  "PREDICTION_FAILED", "INVALID_PROVIDER_OUTPUT", "RESULT_PERSISTENCE_ERROR", "RESULT_COUNT_ERROR",
  "RESULT_TRANSITION_ERROR", "RECOVERY_ERROR", "OPERATION_FAILED", "DIAGNOSTIC_EVENT",
  "23505", "23514", "23502", "22P02", "22001", "42501", "P0002", "PGRST116",
] as const;
export type SafeLogOperation = (typeof operations)[number];
type Level = "error" | "warn" | "info";

// Never invoke getters, coerce strings, traverse errors, or serialize caller objects.
export function ownLogValue(value: unknown, key: string): unknown {
  try {
    if (!value || typeof value !== "object") return undefined;
    return Object.getOwnPropertyDescriptor(value, key)?.value;
  } catch { return undefined; }
}
function allowed<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === "string" && values.includes(value as T);
}
function httpStatus(error: unknown): number | null {
  const response = ownLogValue(error, "response");
  let responseStatus = ownLogValue(response, "status");
  try {
    if (response instanceof Response) {
      responseStatus = Object.getOwnPropertyDescriptor(Response.prototype, "status")?.get?.call(response);
    }
  } catch { /* malformed responses contribute no trusted status */ }
  for (const value of [responseStatus, ownLogValue(ownLogValue(error, "$metadata"), "httpStatusCode"), ownLogValue(error, "status")]) {
    if (typeof value === "number" && Number.isInteger(value) && value >= 100 && value <= 599) return value;
  }
  return null;
}
export function logSafeError(
  operation: SafeLogOperation, error?: unknown, level: Level = "error", code?: unknown, counters?: unknown,
): void {
  try {
    const status = httpStatus(error);
    const providerCode = status === 401 || status === 403 ? "AUTHORIZATION_FAILED"
      : status === 429 ? "RATE_LIMITED" : status !== null && status >= 500 ? "PROVIDER_UNAVAILABLE"
        : status !== null && status >= 400 ? "REQUEST_REJECTED" : "OPERATION_FAILED";
    const rawCode = ownLogValue(error, "code");
    const safeCode = allowed(code, codes) ? code : allowed(rawCode, codes) ? rawCode : providerCode;
    const category = safeCode === "DIAGNOSTIC_EVENT" ? "Diagnostic event"
      : safeCode === "AUTHORIZATION_FAILED" ? "Provider authorization failed"
        : safeCode === "RATE_LIMITED" ? "Provider rate limit reached"
          : safeCode === "PROVIDER_UNAVAILABLE" ? "Provider service failed"
            : safeCode === "REQUEST_REJECTED" ? "Provider rejected request" : "Operation failed";
    const count = ownLogValue(counters, "count");
    const entry = {
      operation: allowed(operation, operations) ? operation : "unknown_operation",
      category, httpStatus: status, code: safeCode,
      ...(typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? { count } : {}),
    };
    console[allowed(level, ["error", "warn", "info"] as const) ? level : "error"]("[photogen]", entry);
  } catch { /* Logging must never affect application control flow. */ }
}
