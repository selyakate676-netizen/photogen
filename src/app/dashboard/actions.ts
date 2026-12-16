'use server';
import { logSafeError } from "@/lib/safe-error-log";


import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { startQueuedPhotoshootGeneration } from '@/lib/photoshoots/orchestration';

export async function retryTraining(formData: FormData) {
  const photoshootId = formData.get('photoshootId') as string;
  if (!photoshootId) return;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return;
  }

  try {
    logSafeError("retry_generation_requested", undefined, "info", "DIAGNOSTIC_EVENT");
    await startQueuedPhotoshootGeneration(photoshootId, user.id);
  } catch (err) {
    logSafeError("retry_generation", err);
  }

  revalidatePath('/account/generated');
}