import { startMvpGenerationForPhotoshoot } from "@/lib/ai/mvp-generation-adapter";
import {
  SAFE_GENERATION_ERROR,
  confirmMockPhotoshootPayment,
  updatePhotoshootStatus,
} from "@/lib/photoshoots/status";
import { createServiceRoleClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";
import { getProviderErrorCode, logGenerationEvent } from "@/lib/ai/generation-log";
import { requireAvailableReferences, snapshotReferenceKeys } from '@/lib/storage-availability';
import { recoveryPollingTarget, requireRecoveryTarget } from '@/lib/ai/recovery-polling';

export async function confirmMockPaymentAndQueue(photoshootId: string, userId: string) {
  const recovery = recoveryPollingTarget();
  if (recovery) requireRecoveryTarget(userId, photoshootId);
  const supabase = await createClient();
  const { data: candidate, error } = await supabase.from('photoshoots')
    .select('id,persona_snapshot,style_id,requested_images_count,payment_source').eq('id', photoshootId).eq('user_id', userId).single();
  if (error || !candidate) return { ok: false as const, code: 'PHOTOSHOOT_NOT_FOUND' as const };
  if (recovery && (candidate.style_id !== 'autumn-route' || candidate.requested_images_count !== 2
    || candidate.payment_source === 'rub')) throw new Error('RECOVERY_ORDER_NOT_ELIGIBLE');
  try {
    await requireAvailableReferences(snapshotReferenceKeys(candidate.persona_snapshot));
  } catch {
    return { ok: false as const, code: 'REFERENCE_MEDIA_UNAVAILABLE' as const };
  }
  const photoshoot = await confirmMockPhotoshootPayment(supabase, photoshootId);

  if (!photoshoot || photoshoot.user_id !== userId) {
    return { ok: false as const, code: "PHOTOSHOOT_NOT_FOUND" as const };
  }

  return {
    ok: true as const,
    photoshoot,
    shouldStartGeneration: photoshoot.status === "queued",
  };
}

export async function startQueuedPhotoshootGeneration(photoshootId: string, userId?: string, source?: 'mockPayment') {
  const recovery = recoveryPollingTarget();
  if (recovery) {
    if (source !== 'mockPayment' || !userId) throw new Error('RECOVERY_MOCK_PAYMENT_ONLY');
    requireRecoveryTarget(userId, photoshootId);
  }
  logGenerationEvent("info", "photoshoot_generation_requested", "photoshoot", photoshootId);
  const sessionClient = await createClient();
  const {
    data: { user },
  } = await sessionClient.auth.getUser();

  if (!user || (userId && user.id !== userId)) {
    throw new Error("Authentication required.");
  }

  const { data: ownedPhotoshoot, error: ownerError } = await sessionClient
    .from("photoshoots")
    .select("id")
    .eq("id", photoshootId)
    .eq("user_id", user.id)
    .single();

  if (ownerError || !ownedPhotoshoot) {
    throw new Error("Photoshoot not found.");
  }

  try {
    return await startMvpGenerationForPhotoshoot(photoshootId, {
      waitForCompletion: false,
      userId: user.id,
      recoveryPolling: Boolean(recovery),
    });
  } catch (error) {
    // Keep the durable claim/IDs on unknown outcomes; never make the order dispatchable again.
    if (recovery) throw new Error('RECOVERY_STOP_INSPECT_SAVED_PREDICTIONS');
    logGenerationEvent(
      "error",
      "provider_start_failed",
      "provider_call",
      photoshootId,
      getProviderErrorCode(error),
    );
    const serviceClient = createServiceRoleClient();
    await updatePhotoshootStatus(
      serviceClient,
      photoshootId,
      "failed",
      SAFE_GENERATION_ERROR.message,
    );
    throw new Error(SAFE_GENERATION_ERROR.code);
  }
}
export async function startQueuedPhotoshootGenerationFromPayment(photoshootId: string) {
  const serviceClient = createServiceRoleClient();
  const { data: photoshoot, error } = await serviceClient
    .from("photoshoots")
    .select("id,user_id,status,payment_source")
    .eq("id", photoshootId)
    .single();

  if (error || !photoshoot || photoshoot.status !== "queued" || photoshoot.payment_source !== "rub") {
    throw new Error("PAYMENT_GENERATION_NOT_READY");
  }

  return startMvpGenerationForPhotoshoot(photoshoot.id, {
    waitForCompletion: false,
    userId: photoshoot.user_id,
  });
}
