import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { callbackOrigin } from '@/lib/auth/callback-origin';

// GET never consumes a one-time token: mail scanners cannot confirm a user.
function token(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{32,256}$/.test(value);
}
function origin(request: Request) {
  return callbackOrigin(process.env.NEXT_PUBLIC_SITE_URL, request.url,
    process.env.NODE_ENV === 'production');
}
const headers = {
  'Cache-Control': 'no-store',
  // HTML form POST must preserve Origin; never send the token-bearing URL as Referer.
  'Referrer-Policy': 'origin',
  'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
};
export async function GET(request: Request) {
  try { origin(request); } catch { return new NextResponse('Configuration unavailable', { status: 503, headers }); }
  const hash = new URL(request.url).searchParams.get('token_hash');
  if (!token(hash)) return new NextResponse('Недействительная ссылка подтверждения.', { status: 400, headers });
  return new NextResponse(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>Подтверждение email</title><h1>Подтвердите email</h1><p>Нажмите кнопку, чтобы подтвердить регистрацию. Затем войдите со своим паролем.</p><form method="post" action="/auth/confirm"><input type="hidden" name="token_hash" value="${hash}"><button type="submit">Подтвердить email</button></form></html>`,
    { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}
export async function POST(request: Request) {
  let base: string;
  try { base = origin(request); } catch { return new NextResponse('Configuration unavailable', { status: 503, headers }); }
  if (request.headers.get('origin') !== base) return new NextResponse('Forbidden', { status: 403, headers });
  const declaredLength = Number(request.headers.get('content-length'));
  if (declaredLength > 4096) return new NextResponse('Request too large', { status: 413, headers });
  let hash: FormDataEntryValue | null;
  try { hash = (await request.formData()).get('token_hash'); } catch { return new NextResponse('Invalid request', { status: 400, headers }); }
  if (!token(hash)) return new NextResponse('Invalid request', { status: 400, headers });
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: hash, type: 'email' });
  const destination = error ? '/login?confirmation=invalid_or_expired' : '/consent?next=%2Faccount%2Fprofile';
  return NextResponse.redirect(new URL(destination, base), { status: 303, headers });
}
