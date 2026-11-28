import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { safeAuthContinuation } from '@/lib/auth/continuation';
import { callbackOrigin } from '@/lib/auth/callback-origin';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  let origin: string;
  try {
    origin = callbackOrigin(process.env.NEXT_PUBLIC_SITE_URL, request.url,
      process.env.NODE_ENV === 'production');
  } catch {
    return new NextResponse('Authentication configuration unavailable', { status: 503 });
  }
  const code = searchParams.get('code');
  const next = safeAuthContinuation(searchParams.get('next'));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/consent?next=${encodeURIComponent(next)}`);
    }
  }
  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
