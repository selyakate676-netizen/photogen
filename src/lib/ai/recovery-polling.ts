/** Explicit recovery-only runner. Never uses the retrying Replicate SDK. */
export function recoveryPollingTarget() {
  const mode = process.env.RECOVERY_GENERATION_MODE;
  if (!mode) return null;
  if (mode !== 'approved-polling-v1') throw new Error('RECOVERY_MODE_INVALID');
  const userId = process.env.RECOVERY_GENERATION_USER_ID;
  const photoshootId = process.env.RECOVERY_GENERATION_PHOTOSHOOT_ID;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!userId || !photoshootId || !uuid.test(userId) || !uuid.test(photoshootId))
    throw new Error('RECOVERY_TARGET_REQUIRED');
  if (process.env.CLOUDPAYMENTS_API_SECRET || process.env.NEXT_PUBLIC_CLOUDPAYMENTS_PUBLIC_ID
    || process.env.REPLICATE_WEBHOOK_SIGNING_SECRET)
    throw new Error('RECOVERY_FORBIDDEN_CREDENTIALS');
  return { userId, photoshootId };
}

export function requireRecoveryTarget(userId: string, photoshootId: string) {
  const target = recoveryPollingTarget();
  if (!target || target.userId !== userId || target.photoshootId !== photoshootId)
    throw new Error('RECOVERY_TARGET_MISMATCH');
}

type Dependencies = {
  claim: (signal: AbortSignal) => Promise<boolean>;
  prepare: (signal: AbortSignal) => Promise<readonly Record<string, unknown>[]>;
  recordPrediction: (ids: string[], signal: AbortSignal) => Promise<void>;
  saveResult: (output: unknown, index: number, signal: AbortSignal) => Promise<string>;
  complete: (keys: string[], signal: AbortSignal) => Promise<void>;
  diagnosticId: (id: string) => void;
  fetcher?: typeof fetch;
  deadlineMs?: number;
  requestMs?: number;
  pollMs?: number;
};

export async function runRecoveryPolling(token: string, deps: Dependencies) {
  const deadline = AbortSignal.timeout(Math.min(deps.deadlineMs ?? 600_000, 600_000));
  const fetcher = deps.fetcher ?? fetch;
  // Also bound callbacks; an ignored abort cannot progress to another CREATE.
  async function bounded<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
    deadline.throwIfAborted();
    const signal = AbortSignal.any([deadline, AbortSignal.timeout(Math.min(deps.requestMs ?? 30_000, 30_000))]);
    let listener: () => void = () => {};
    try {
      return await Promise.race([operation(signal), new Promise<never>((_, reject) => {
        listener = () => reject(new Error('RECOVERY_NETWORK_OR_DEADLINE_TIMEOUT'));
        signal.addEventListener('abort', listener, { once: true });
        if (signal.aborted) listener();
      })]);
    } finally { signal.removeEventListener('abort', listener); }
  }
  async function request(path: string, method: 'GET' | 'POST', input?: unknown) {
    return bounded(async signal => {
      const response = await fetcher('https://api.replicate.com/v1/' + path, {
        method, redirect: 'error', signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        ...(input ? { body: JSON.stringify({ input }) } : {}),
      });
      // No retry, including 429, 5xx, transport errors or malformed response.
      if (!response.ok) throw new Error('RECOVERY_PROVIDER_HTTP_' + response.status);
      return await response.json() as { id?: string; status?: string; output?: unknown };
    });
  }
  if (!await bounded(deps.claim)) return { predictionId: '', resultImages: [], claimed: false };
  const inputs = await bounded(deps.prepare);
  if (inputs.length !== 2) throw new Error('RECOVERY_REQUIRES_EXACTLY_TWO');
  const ids: string[] = [], keys: string[] = [];
  let creates = 0;
  for (const input of inputs) {
    deadline.throwIfAborted();
    if (++creates > 2) throw new Error('RECOVERY_CREATE_LIMIT');
    const prediction = await request('models/google/nano-banana-2/predictions', 'POST', input);
    if (!prediction.id || !/^[a-zA-Z0-9_-]{1,128}$/.test(prediction.id) || ids.includes(prediction.id))
      throw new Error('RECOVERY_AMBIGUOUS_CREATE_STOP');
    ids.push(prediction.id);
    deps.diagnosticId(prediction.id);
    // Persist BEFORE polling/download/another CREATE. Failure must stop the order.
    await bounded(signal => deps.recordPrediction([...ids], signal));
    let current = prediction;
    while (!['succeeded', 'failed', 'canceled'].includes(current.status ?? '')) {
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => { clearTimeout(timer); reject(new Error('RECOVERY_DEADLINE')); };
        const timer = setTimeout(() => { deadline.removeEventListener('abort', onAbort); resolve(); }, deps.pollMs ?? 5000);
        deadline.addEventListener('abort', onAbort, { once: true });
        if (deadline.aborted) onAbort();
      });
      current = await request('predictions/' + prediction.id, 'GET');
      if (current.id !== prediction.id) throw new Error('RECOVERY_PREDICTION_MISMATCH');
    }
    if (current.status !== 'succeeded') throw new Error('RECOVERY_PREDICTION_FAILED');
    keys.push(await bounded(signal => deps.saveResult(current.output, keys.length + 1, signal)));
  }
  if (new Set(keys).size !== 2) throw new Error('RECOVERY_RESULT_COUNT');
  await bounded(signal => deps.complete(keys, signal));
  return { predictionId: ids.join(','), resultImages: keys, claimed: true };
}
