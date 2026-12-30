/** A small number beside a menu item: unread messages, items in the cart. */
export function NavCount({ count, what }: { count?: number; what?: string }) {
  if (!count) return null
  return (
    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-signal px-1.5 text-micro font-semibold tabular-nums text-rail">
      {count > 99 ? '99+' : count}
      {what && <span className="sr-only"> {what}</span>}
    </span>
  )
}
