import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * White-label routing.
 *
 * Requests that arrive on a verified custom domain are served from the
 * workspace's published assistant at the site root (`/`), so the visitor never
 * sees `/a/<projectId>` in the address bar. Every other path passes straight
 * through, which keeps the embed script, API routes and deep links working on
 * the custom domain.
 *
 * No database access happens here on purpose: proxy runs before the route
 * handler, so the hostname is only forwarded to `/domains/<host>`, which does
 * the verified-domain lookup inside the normal Node.js request lifecycle.
 */

const INTERNAL_HOSTS = new Set(['127.0.0.1', '0.0.0.0', '::1', '[::1]'])

const INTERNAL_SUFFIXES = [
  'localhost',
  'vercel.app',
  'vercel.sh',
  'now.sh',
  'ideavo.ai',
  'e2b.app',
  'e2b.dev',
]

const PRIVATE_RANGE = /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/

let configuredHosts: Set<string> | null = null

function appHosts() {
  if (configuredHosts) return configuredHosts
  const hosts = new Set<string>()
  for (const raw of [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ]) {
    if (!raw) continue
    try {
      const url = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`)
      hosts.add(url.hostname.toLowerCase())
    } catch {
      // ignore malformed env values
    }
  }
  configuredHosts = hosts
  return hosts
}

export function hostFrom(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-host')
  const raw = (forwarded ?? request.headers.get('host') ?? '').split(',')[0] ?? ''
  return raw.trim().toLowerCase().replace(/:\d+$/, '')
}

export function isAppHost(hostname: string) {
  if (!hostname) return true
  if (INTERNAL_HOSTS.has(hostname)) return true
  if (PRIVATE_RANGE.test(hostname)) return true
  if (appHosts().has(hostname)) return true
  return INTERNAL_SUFFIXES.some(
    (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`),
  )
}

export function proxy(request: NextRequest) {
  const host = hostFrom(request)

  if (isAppHost(host)) return NextResponse.next()

  const { pathname } = request.nextUrl
  if (pathname !== '/' && pathname !== '/index.html') return NextResponse.next()

  const url = request.nextUrl.clone()
  url.pathname = `/domains/${encodeURIComponent(host)}`
  url.search = ''
  return NextResponse.rewrite(url)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}
