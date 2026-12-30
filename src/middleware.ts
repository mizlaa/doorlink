import { type NextRequest } from 'next/server'
import { rememberPath } from '@/lib/current-path'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  rememberPath(request)
  return updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw.js|robots.txt|sitemap.xml|manifest.webmanifest|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2)$).*)',
  ],
}
