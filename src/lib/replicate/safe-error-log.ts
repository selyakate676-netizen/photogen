import { logSafeError } from "@/lib/safe-error-log";

export function logReplicateLookupFailure(
  operation: "legacy_lora_model_lookup" | "nano_banana_model_lookup" | "flux_lora_identity_model_lookup",
  error: unknown,
): void {
  logSafeError(operation, error);
}
