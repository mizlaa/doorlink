import Link from 'next/link'

/**
 * The header's route into search.
 *
 * A real GET form rather than a button that opens a modal: it submits
 * without JavaScript, the result is a shareable URL, and there is no
 * overlay to trap focus. Small screens get a single icon link instead: a
 * search field and a menu button side by side in a 390px header leaves
 * room for neither.
 */
export function HeaderSearch() {
  return (
    <form action="/search" className="flex items-center">
      <label htmlFor="header-search" className="sr-only">
        Search Doorlink
      </label>
      <input
        id="header-search"
        name="q"
        type="search"
        placeholder="Search"
        className="h-10 w-28 rounded border border-edge/70 bg-rail px-3 text-sm text-graphite placeholder:text-zinc focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal xl:w-48"
      />
    </form>
  )
}

export function HeaderSearchLink() {
  return (
    <Link
      href="/search"
      aria-label="Search"
      className="inline-flex h-11 w-11 items-center justify-center rounded text-graphite hover:bg-paper"
    >
      <svg width="20" height="20" viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <circle cx="9.5" cy="9.5" r="5.5" stroke="currentColor" strokeWidth="1.7" />
        <path d="m17 17-3.4-3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </Link>
  )
}
