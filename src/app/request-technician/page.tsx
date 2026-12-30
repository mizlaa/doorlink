import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { emailConfigured } from '@/lib/email'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { LOCATION_COOKIE, parseLocationCookie, startingLocation } from '@/lib/location'
import { jobTitleFor } from '@/lib/find/guide'
import { PageHeader } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { NotConnected } from '@/components/ui/NotConnected'
import { describeSpec, familyOf } from '@/lib/configurator/options'
import { designAsBrief, parseDesign } from '@/lib/configurator/design'
import { RequestForm } from './RequestForm'

export const metadata: Metadata = {
  title: 'Post a job',
  description:
    'Describe the work, get quotes from door and gate technicians in your area, and choose who to hire.',
  alternates: { canonical: '/request-technician' },
}

type PageProps = { searchParams: Promise<{ spec?: string; about?: string; postcode?: string; suburb?: string }> }

export default async function RequestTechnicianPage({ searchParams }: PageProps) {
  const { spec, about, postcode, suburb } = await searchParams
  const session = await getSession()

  // A door designed in the configurator arrives as a spec in the query
  // string. It is re-parsed here rather than trusted, and it prefills the
  // form rather than submitting anything on the customer's behalf — they
  // still read it and press the button.
  let prefill: { title: string; message?: string } | undefined
  const aboutTitle = jobTitleFor(about)
  if (aboutTitle) prefill = { title: aboutTitle }
  if (spec) {
    try {
      const parsed = parseDesign(JSON.parse(spec))
      const type = describeSpec(parsed)[0]?.value ?? 'garage door'
      const garage = familyOf(parsed.productType) === 'garage'
      // "Roller shutter" and "Sliding gate" already name the product; a
      // garage door type ("Sectional") does not.
      const product = garage ? `${type.toLowerCase()} garage door` : type.toLowerCase()
      prefill = {
        title: `New ${product}: supply and install`,
        message: `I've designed a ${garage ? 'door' : product} on Doorlink and would like a price to supply and install it.\n\n${designAsBrief(parsed)}\n\nThese are general options, not one brand's product, so please suggest the closest match you can supply.`,
      }
    } catch {
      prefill = undefined
    }
  }

  const area = startingLocation({ postcode, suburb }, parseLocationCookie((await cookies()).get(LOCATION_COOKIE)?.value))

  let serviceCategories
  let models
  let phone = ''
  try {
    let user
    ;[serviceCategories, models, user] = await Promise.all([
      prisma.serviceCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, description: true },
      }),
      prisma.model.findMany({
        orderBy: { name: 'asc' },
        include: { manufacturer: { select: { name: true } } },
      }),
      session ? prisma.user.findUnique({ where: { id: session.userId }, select: { phone: true } }) : null,
    ])
    phone = user?.phone ?? ''
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <Page width="reading">
        <NotConnected feature="Posting a job" />
      </Page>
    )
  }

  return (
    <Page width="reading">
      <PageHeader title="Post a job" subtitle="Local technicians quote. You pick who to hire." />

      <RequestForm
        prefill={prefill}
        defaults={{
          suburb: area?.suburb ?? '',
          state: area?.state ?? '',
          postcode: area?.postcode ?? '',
          name: session?.name ?? '',
          email: session?.email ?? '',
          phone,
        }}
        signedIn={Boolean(session)}
        emailsQuotes={emailConfigured()}
        serviceCategories={serviceCategories.map((c) => ({
          id: c.id,
          label: c.name,
          description: c.description,
        }))}
        models={models.map((model) => ({
          id: model.id,
          label: `${model.modelCode} | ${model.manufacturer.name} ${model.name}`,
        }))}
      />
    </Page>
  )
}
