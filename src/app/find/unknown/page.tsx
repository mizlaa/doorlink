import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { Steps } from '@/components/customer/Steps'
import { GUIDE_NEEDS, GUIDE_PRODUCTS, guideFor, type GuideNeed, type GuideProduct } from '@/lib/find/guide'

export const metadata: Metadata = {
  title: 'Not sure what you need?',
  description: 'Two quick questions, then where to find the make and model on your door, gate, shutter or motor and what to do next.',
  alternates: { canonical: '/find/unknown' },
}

type PageProps = { searchParams: Promise<{ what?: string; need?: string }> }

/**
 * Each answer is a link, so the Back button undoes one answer at a time
 * and the page works before any script has loaded.
 */
export default async function FindUnknownPage({ searchParams }: PageProps) {
  const params = await searchParams
  const what = params.what && Object.hasOwn(GUIDE_PRODUCTS, params.what) ? (params.what as GuideProduct) : null
  const need = what && params.need && Object.hasOwn(GUIDE_NEEDS, params.need) ? (params.need as GuideNeed) : null
  const answer = what && need ? guideFor(what, need) : null
  const steps = [
    { name: 'What it is', href: '/find/unknown' },
    { name: 'What you need', href: `/find/unknown?what=${what}` },
    { name: 'What to do' },
  ]

  return (
    <Page width="reading">
      <PageHeader title="Not sure what you need?" subtitle="Two quick questions and we’ll point you the right way." back={{ href: '/find', label: 'Find your product' }} />
      <Steps label="Working out what you need" steps={steps} current={answer ? 2 : what ? 1 : 0} />

      {!what && <Choices question="What is it?" options={Object.entries(GUIDE_PRODUCTS).map(([id, label]) => ({ label, href: `/find/unknown?what=${id}` }))} />}

      {what && !answer && (
        <Choices
          question={`${GUIDE_PRODUCTS[what]}: what do you need?`}
          options={Object.entries(GUIDE_NEEDS).map(([id, label]) => ({ label, href: `/find/unknown?what=${what}&need=${id}` }))}
        />
      )}

      {what && need && answer && (
        <div className="flex flex-col gap-8">
          <section aria-labelledby="next-heading">
            <h2 id="next-heading" className="text-base font-semibold text-graphite">
              What to do next
            </h2>
            <p className="mt-1 text-sm text-graphite-soft">
              {GUIDE_PRODUCTS[what]} · {GUIDE_NEEDS[need].toLowerCase().replace(/^i /, 'I ')}
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {answer.steps.map((step, index) => (
                <li key={step.href}>
                  <Link
                    href={step.href}
                    className={`flex min-h-16 items-center justify-between gap-4 rounded-lg border px-4 py-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${
                      index === 0 ? 'border-signal bg-signal text-white hover:bg-signal-hover' : 'border-line bg-rail text-graphite hover:border-signal'
                    }`}
                  >
                    <span>
                      <span className="block font-semibold">{step.title}</span>
                      <span className={index === 0 ? 'block text-sm text-white/90' : 'block text-sm text-graphite-soft'}>{step.hint}</span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="look-heading">
            <h2 id="look-heading" className="text-base font-semibold text-graphite">
              Where to find the make and model
            </h2>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-graphite-soft marker:text-edge">
              {answer.look.map((line) => (
                <li key={line}>{line}</li>
              ))}
              <li>Take a photo of the label and of the whole thing. A technician can often tell from those.</li>
            </ul>
            <p className="mt-4 rounded-lg border border-caution/30 bg-caution-tint px-4 py-3 text-sm text-graphite">
              Don’t open covers or touch springs and cables. They can be live or under tension.
            </p>
          </section>
        </div>
      )}
    </Page>
  )
}

function Choices({ question, options }: { question: string; options: Array<{ label: string; href: string }> }) {
  return (
    <section aria-labelledby="question">
      <h2 id="question" className="text-lg font-semibold text-graphite">
        {question}
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <li key={option.href}>
            <Link
              href={option.href}
              className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-edge/50 bg-rail px-4 py-3 font-medium text-graphite transition-colors hover:border-signal hover:bg-signal-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              {option.label}
              <span aria-hidden="true" className="text-signal">
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
