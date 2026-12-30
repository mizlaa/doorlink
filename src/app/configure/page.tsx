import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import { getSession } from '@/lib/auth'
import { parseDesign } from '@/lib/configurator/design'
import { DESIGNER_START_SPEC, PRODUCT_TYPES, specForType, type ProductType } from '@/lib/configurator/options'
import { aiImagesAvailable } from '@/lib/ai/design-image'
import { LOCATION_COOKIE, parseLocationCookie, readLocation } from '@/lib/location'
import { loadMotorCandidates } from '@/lib/motors/catalogue'
import { loadOpeners } from '@/lib/configurator/openers'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { Designer } from './Designer'

export const metadata: Metadata = {
  title: 'Design your garage door',
  description:
    'Design a garage door, gate, fence or shutter on a house in 3D, compare local companies’ own prices and request a free on-site measure.',
  alternates: { canonical: '/configure' },
}

export const viewport: Viewport = {
  themeColor: '#0E1A2A',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
}

// The photo preview waits up to 90 seconds for the picture; actions share their page's limit.
export const maxDuration = 120

type PageProps = { searchParams: Promise<{ spec?: string; saved?: string; product?: string; postcode?: string; suburb?: string }> }

export default async function ConfigurePage({ searchParams }: PageProps) {
  const params = await searchParams
  const session = await getSession()

  // A design can arrive in the URL (a shared link, coming back from sign-in).
  // It goes through the same validator as a stored one: nothing from a
  // query string is trusted to be a well-formed design.
  let initialSpec
  if (params.spec) {
    try {
      initialSpec = parseDesign(JSON.parse(params.spec))
    } catch {
      initialSpec = undefined
    }
  } else if (params.product && PRODUCT_TYPES.some((type) => type.id === params.product)) {
    // A link straight to one product ("/configure?product=swing-gate"), starting from its own defaults.
    initialSpec = specForType(DESIGNER_START_SPEC, params.product as ProductType)
  }

  // Opened from My designs: saving can then update that design. Someone else's id is ignored.
  let savedDesign: { id: string; name: string } | null = null
  if (session && params.saved) {
    try {
      savedDesign = await prisma.doorConfiguration.findFirst({
        where: { id: params.saved, userId: session.userId },
        select: { id: true, name: true },
      })
    } catch (error) {
      if (!isDatabaseUnreachable(error)) throw error
    }
  }

  const store = await cookies()
  const initialLocation =
    (params.postcode ? readLocation({ postcode: params.postcode, suburb: params.suburb }) : null) ??
    parseLocationCookie(store.get(LOCATION_COOKIE)?.value)

  const [motors, openers] = await Promise.all([loadMotorCandidates(), loadOpeners()])

  return (
    <Designer
      signedIn={Boolean(session)}
      role={session?.role ?? null}
      motors={motors}
      openers={openers}
      initialSpec={initialSpec}
      savedDesign={savedDesign}
      initialLocation={initialLocation}
      previewAvailable={aiImagesAvailable()}
    />
  )
}
