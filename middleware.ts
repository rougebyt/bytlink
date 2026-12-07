import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static, _next/image, favicon.ico
     * - /portal/* (public client-facing view, no auth required)
     * - /api/webhooks/* (payment webhooks, verified internally)
     */
    '/((?!_next/static|_next/image|favicon.ico|portal/|api/webhooks).*)',
  ],
}
