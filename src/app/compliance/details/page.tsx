import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { Panel, PanelBody } from '@/components/ui/Panel'
import { completeness, expiryWarnings } from '@/lib/compliance/profile'
import { legislationFor } from '@/lib/compliance/jurisdiction'
import { can } from '@/lib/rbac'
import { Notice } from '@/components/business/ui'
import { businessKeyFor, loadBusinessDetails } from '@/lib/pricing/business'
import { ComplianceDetailsForm, LogoForm } from './DetailsForms'

export const metadata: Metadata = { title: 'Your compliance details' }

export default async function ComplianceDetailsPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()

  let profile
  let business = null
  try {
    profile = await prisma.complianceProfile.findUnique({ where: { userId: session.userId } })
    if (can(session.role, 'pricing:write:own')) business = await loadBusinessDetails(businessKeyFor(session))
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <NotConnected feature="Your compliance details" reason="Can't reach the database right now." />
      </div>
    )
  }

  // Blanks start from the business's own details, so nobody types them twice.
  // They still have to be saved: a document prints only what was confirmed here.
  const known: Record<string, string> = business
    ? { businessName: business.businessName, abn: business.abn, phone: business.phone, email: business.email, state: business.state }
    : {}
  const filledIn = Object.keys(known).filter((field) => known[field] && !(profile as Record<string, unknown> | null)?.[field])
  const initial = { ...(profile as Record<string, unknown> | null), ...Object.fromEntries(filledIn.map((field) => [field, known[field]])) }

  const status = completeness(profile)
  // Named only when it is blank on this screen: what we filled in needs a save, not typing.
  const stillBlank = completeness(initial as Parameters<typeof completeness>[0]).missingRequired
  const warnings = expiryWarnings(profile)
  const legislation = legislationFor((initial.state as string | null) ?? null)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-graphite">Your compliance details</h1>
        <p className="max-w-prose text-graphite-soft">
          Used on every document in the pack. You can save and finish later.
        </p>
        <p className="text-sm text-graphite-soft">
          <span className="font-medium text-graphite">
            {status.filled} of {status.total}
          </span>{' '}
          required fields filled.{' '}
          {status.canIssue ? (
            <Link href="/compliance/pack" className="font-medium text-signal hover:text-signal-hover">
              Open your pack →
            </Link>
          ) : (
            'The pack can be issued once all of them are.'
          )}
        </p>
      </header>

      {filledIn.length > 0 && <Notice>We filled in what we know from your business details. Check it and save.</Notice>}

      {stillBlank.length > 0 && (
        <Panel className="border-caution/30 bg-caution-tint">
          <PanelBody>
            <h2 className="text-sm font-semibold text-caution">Still needed before a document can be issued</h2>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-graphite">
              {stillBlank.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      )}

      {warnings.length > 0 && (
        <Panel className="border-bad/30 bg-bad/5">
          <PanelBody>
            <h2 className="text-sm font-semibold text-bad">Insurance needs attention</h2>
            <ul className="mt-2 flex flex-col gap-1 text-sm text-graphite">
              {warnings.map((warning) => (
                <li key={warning.label}>
                  {warning.label} {warning.expired ? 'expired' : 'expires'} on{' '}
                  {warning.date.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney' })}
                  {warning.expired ? '.' : `, ${warning.daysRemaining} days away.`}
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      )}

      {legislation.gap && (
        <Panel className="border-caution/30 bg-caution-tint">
          <PanelBody>
            <h2 className="text-sm font-semibold text-caution">Legislation for your state</h2>
            <p className="mt-1 max-w-prose text-sm text-graphite">{legislation.gap}</p>
          </PanelBody>
        </Panel>
      )}

      <section className="flex flex-col gap-4 border-t border-line pt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-deep">Your logo</h2>
        <LogoForm logoDataUri={profile?.logoDataUri ?? null} />
      </section>

      <ComplianceDetailsForm profile={initial} />
    </div>
  )
}
