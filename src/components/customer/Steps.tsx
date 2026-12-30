import Link from 'next/link'
import { cn } from '@/lib/utils'

/** Where someone is in a short process. Steps already done can link back. */
export function Steps({ label, steps, current }: { label: string; steps: Array<{ name: string; href?: string }>; current: number }) {
  return (
    <nav aria-label={label} className="mb-4">
      <ol className="flex gap-2">
        {steps.map((step, index) => {
          const done = index < current
          const here = index === current
          const text = (
            <>
              <span className={cn('block h-1 rounded-full', done || here ? 'bg-signal' : 'bg-edge/30')} aria-hidden="true" />
              <span className={cn('mt-2 block text-micro sm:text-sm', here ? 'font-semibold text-graphite' : done ? 'text-signal' : 'text-zinc-deep')}>
                <span aria-hidden="true">{done ? '✓' : index + 1} </span>
                {step.name}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </>
          )
          return (
            <li key={step.name} className="min-w-0 flex-1" aria-current={here ? 'step' : undefined}>
              {done && step.href ? (
                <Link href={step.href} className="block min-h-11 rounded hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal">
                  {text}
                </Link>
              ) : (
                <div className="min-h-11">{text}</div>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export const QUOTE_STEPS = ['Design', 'Your area', 'Compare', 'Book'] as const
