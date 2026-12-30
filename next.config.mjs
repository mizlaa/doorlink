import { PHASE_PRODUCTION_BUILD } from 'next/constants.js'
import { assertBuildSettings } from './scripts/ops/build-settings.mjs'

const isReplitPreview = process.env.DOORLINK_PREVIEW === 'true'

/**
 * What pages may load, sent as Report-Only: browsers note anything outside
 * the list in their console and block nothing. Once those notes are clean on
 * the live site, rename the header to Content-Security-Policy to enforce it.
 * Next writes small inline scripts into each page, hence 'unsafe-inline'.
 */
function contentSecurityPolicy() {
  const development = process.env.NODE_ENV === 'development'
  let supabase = ''
  try {
    supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin
  } catch {
    // Not set: files come from this site only.
  }
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}`,
    "font-src 'self' data:",
    // The 3D scenes load textures through blob: addresses; photos upload straight to Supabase.
    `connect-src 'self' data: blob: ${supabase}${development ? ' ws:' : ''}`,
    "worker-src 'self' blob:",
    `frame-src 'self' blob: ${supabase}`,
    `object-src 'self' ${supabase}`,
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com https://connect.stripe.com https://billing.stripe.com",
    "frame-ancestors 'none'",
  ]
    .map((rule) => rule.replace(/\s+/g, ' ').trim())
    .join('; ')
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // A normal build/type-check must never overwrite a live preview's assets.
  distDir: process.env.DOORLINK_PREVIEW === 'true' ? '.next-preview' : '.next',
  typescript: {
    tsconfigPath: process.env.DOORLINK_PREVIEW === 'true' ? 'tsconfig.preview.json' : 'tsconfig.json',
  },
  // Avoid recompiling recently visited screens while moving between tools
  // in the development preview. Production serves prebuilt routes.
  onDemandEntries: {
    maxInactiveAge: 5 * 60 * 1000,
    pagesBufferLength: 8,
  },
  // The development badge (the black circle bottom-left) is replaced by
  // the app's own loading ring; build errors still show as an overlay.
  devIndicators: false,
  images: { formats: ['image/avif', 'image/webp'], remotePatterns: [] },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  // The 3D experience page is hidden unless its flag is on for this build.
  // Redirect at the config level so the answer is a real 307, not a streamed 200.
  async redirects() {
    return process.env.NEXT_PUBLIC_FEATURE_3D_V2 === '1'
      ? []
      : [{ source: '/doorlink', destination: '/', permanent: false }]
  },
  async headers() {
    const framingHeaders = isReplitPreview
      ? [
          {
            key: 'Content-Security-Policy',
            value:
              "frame-ancestors 'self' https://replit.com https://*.replit.com https://*.replit.dev https://*.replit.app",
          },
        ]
      : [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicy() },
        ]

    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          ...framingHeaders,
          { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=()' },
          // HTTPS only, once deployed (browsers ignore this over plain http in development).
          ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
        ],
      },
    ]
  },
}

export default function config(phase) {
  // `next lint` reports itself as a build too, and needs no settings.
  if (phase === PHASE_PRODUCTION_BUILD && !process.argv.includes('lint')) assertBuildSettings(process.env)
  return nextConfig
}
