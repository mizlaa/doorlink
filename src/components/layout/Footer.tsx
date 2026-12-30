import Link from 'next/link'

const GROUPS = [
  {
    title: 'Help',
    links: [
      { href: '/support', label: 'Support' },
      { href: '/manuals', label: 'Manuals' },
      { href: '/tools', label: 'Tools' },
    ],
  },
  {
    title: 'Trade',
    links: [
      { href: '/plans', label: 'Trade plans' },
      { href: '/rules', label: 'Rules and approvals' },
      { href: '/data-sources', label: 'Data sources' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/legal/terms', label: 'Terms' },
      { href: '/legal/privacy', label: 'Privacy' },
      { href: '/legal', label: 'All legal' },
    ],
  },
]

export function Footer() {
  return (
    // The extra space at the bottom on a phone clears the bottom bar.
    <footer className="border-t border-line bg-rail pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-0">
      <div className="mx-auto flex max-w-shell flex-col gap-8 px-4 py-8 text-sm sm:flex-row sm:justify-between">
        <p className="max-w-xs text-zinc-deep sm:order-first">
          © {new Date().getFullYear()} Doorlink. Automated doors, connected professionals.
        </p>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 sm:gap-x-12">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="font-semibold text-graphite">{group.title}</h2>
              <ul className="mt-1">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="flex min-h-11 items-center text-zinc-deep hover:text-graphite hover:underline sm:min-h-8"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  )
}
