/** A line drawing of the kind of part, for a listing without a photo. Unknown kinds get a plain box. */
const SHAPES: Array<[RegExp, React.ReactNode]> = [
  [/remote|accessor|keypad/, <><rect x="17" y="6" width="14" height="36" rx="6" /><circle cx="24" cy="16" r="2.5" /><circle cx="24" cy="25" r="2.5" /><path d="M22 35h4" /></>],
  [/lock/, <><rect x="11" y="21" width="26" height="20" rx="4" /><path d="M16 21v-6a8 8 0 0 1 16 0v6M24 29v5" /></>],
  [/shutter|tub/, <><rect x="7" y="7" width="34" height="9" rx="3" /><path d="M11 16v25h26V16M11 23h26M11 30h26M11 37h26" /></>],
  [/opener|motor|gate/, <><rect x="8" y="14" width="24" height="16" rx="4" /><path d="M32 22h10M14 30v5M26 30v5M14 21h8" /></>],
]

export function CategoryIcon({ slug }: { slug: string }) {
  return (
    <svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {SHAPES.find(([match]) => match.test(slug))?.[1] ?? <path d="M24 6 40 15v18L24 42 8 33V15zM8 15l16 9 16-9M24 24v18" />}
    </svg>
  )
}
