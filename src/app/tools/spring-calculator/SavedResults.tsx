import type { Prisma } from '@prisma/client'
import { ConfirmButton } from '@/components/ui/ConfirmButton'
import { lengthFromInch, round, springRateText, weightFromLb } from '@/lib/spring-calculator/units'
import { deleteCalculation } from './actions'

export type SavedCalculation = Prisma.SpringCalculationGetPayload<{ include: { asset: { select: { name: true } } } }>

const mm = (inches: number) => `${round(lengthFromInch(inches, 'metric'), 1)} mm`
const kg = (pounds: number) => `${round(weightFromLb(pounds, 'metric'), 1)} kg`

/** Everything that was typed in and worked out, in metric, skipping what wasn't used. */
function rowsFor(c: SavedCalculation): Array<[string, string]> {
  const measured = c.method === 'EXISTING_SPRING'
  const rows: Array<[string, string | null]> = [
    [measured ? 'Strength of the spring measured' : 'Strength each spring needs', c.ipptPerSpring === null ? null : springRateText(c.ipptPerSpring, 'metric')],
    ['Pull per spring', c.pullPerSpringLb === null ? null : kg(c.pullPerSpringLb)],
    ['Estimated turns', c.turns === null ? null : String(round(c.turns, 2))],
    ['Springs', String(c.springCount)],
    ['Door weight', c.doorWeightLb === null ? null : kg(c.doorWeightLb)],
    ['Door height', c.doorHeightIn === null ? null : mm(c.doorHeightIn)],
    ['Cable drum diameter', c.drumDiameterIn === null ? null : mm(c.drumDiameterIn)],
    ['Wire diameter', c.wireDiameterIn === null ? null : mm(c.wireDiameterIn)],
    ['Inside diameter', c.insideDiameterIn === null ? null : mm(c.insideDiameterIn)],
    ['Spring body length', c.bodyLengthIn === null ? null : mm(c.bodyLengthIn)],
    ['Estimated service life', c.lifeYears === null ? null : `${round(c.lifeYears, 1)} years`],
  ]
  return rows.filter((row): row is [string, string] => row[1] !== null)
}

export function SavedResults({ saved }: { saved: SavedCalculation[] }) {
  return (
    <section id="saved-results" className="scroll-mt-6 pb-24">
      <h2 className="text-base font-semibold text-graphite">Your saved results</h2>
      <p className="mt-1 text-sm text-graphite-soft">Estimates only. Check each one before you replace a spring.</p>
      <ul className="mt-3 flex flex-col gap-3">
        {saved.map((c) => (
          <li key={c.id} className="rounded-lg border border-line bg-rail p-4 shadow-panel">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="font-medium text-graphite">{c.doorLabel || c.asset?.name || (c.springType === 'EXTENSION' ? 'Extension spring' : 'Torsion spring')}</p>
              <p className="text-micro text-zinc-deep">
                {c.reference} · {c.createdAt.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium' })}
              </p>
            </div>
            <dl className="mt-2 grid gap-x-8 text-sm sm:grid-cols-2">
              {rowsFor(c).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-0.5">
                  <dt className="text-zinc-deep">{label}</dt>
                  <dd className="text-right text-graphite">{value}</dd>
                </div>
              ))}
            </dl>
            <form action={deleteCalculation} className="mt-2 flex justify-end">
              <input type="hidden" name="id" value={c.id} />
              <ConfirmButton question="Delete this result?" pendingLabel="Deleting…" />
            </form>
          </li>
        ))}
      </ul>
    </section>
  )
}
