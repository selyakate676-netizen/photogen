import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { callbackOrigin } from '@/lib/auth/callback-origin'

export async function POST(request: Request) {
  let origin: string
  try {
    origin = callbackOrigin(process.env.NEXT_PUBLIC_SITE_URL, request.url,
      process.env.NODE_ENV === 'production')
  } catch {
    return new NextResponse('Authentication configuration unavailable', { status: 503 })
  }
  const supabase = await createClient()

  // Check if a user's session exists
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    const { error } = await supabase.auth.signOut()
    if (error) return NextResponse.json({ error: 'SIGNOUT_FAILED' }, { status: 503 })
  }

  revalidatePath('/', 'layout')
  const response = NextResponse.redirect(new URL('/login', origin), {
    status: 303,
  })
  response.headers.set('Cache-Control', 'no-store')
  return response
}
