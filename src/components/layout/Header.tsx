import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { DoorlinkLogo } from '@/components/brand/DoorlinkLogo'
import { AUTH_UNAVAILABLE_MESSAGE, isAuthServiceUnavailable } from '@/lib/supabase/auth-service'
import { signOutAction } from '@/lib/auth-session'
import { AccountMenu } from './AccountMenu'
import { HeaderSearch, HeaderSearchLink } from './HeaderSearch'
import { loadNavigation } from './load-navigation'
import { MobileNavToggle } from './MobileNavToggle'
import { PrimaryNav } from './PrimaryNav'
import { SignInLink } from './SignInLink'

export async function Header() {
  // What appears here, and what it is called, is decided in lib/navigation.
  const { session, navigation } = await loadNavigation()
  const unread = navigation.groups
    .flatMap((group) => group.items)
    .filter((item) => item.href === '/messages' || item.href === '/notifications')
    .reduce((sum, item) => sum + (item.count ?? 0), 0)

  // The desktop menu leaves out what is already in the row beside it.
  const inRow = new Set(navigation.primary.map((item) => item.href))
  const menuGroups = navigation.groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !inRow.has(item.href)) }))
    .filter((group) => group.items.length > 0)

  return (
    <>
      {isAuthServiceUnavailable() && (
        <p
          role="status"
          className="border-b border-line bg-caution-tint px-4 py-2 text-center text-sm text-graphite"
        >
          {AUTH_UNAVAILABLE_MESSAGE}
        </p>
      )}
      <header className="relative z-20 border-b border-line bg-rail">
        <div className="mx-auto flex h-16 max-w-shell items-center justify-between gap-4 px-4">
          <Link href="/" className="shrink-0 text-lg text-graphite" aria-label="Doorlink home">
            <DoorlinkLogo />
          </Link>

          <div className="hidden min-w-0 items-center gap-3 lg:flex">
            <nav aria-label="Main">
              <PrimaryNav items={navigation.primary} />
            </nav>
            <HeaderSearch />
            {session ? (
              <AccountMenu
                name={session.name}
                groups={menuGroups}
                unread={unread}
                signOutAction={signOutAction}
              />
            ) : (
              <SignInLink className="flex h-11 items-center whitespace-nowrap border-l border-line pl-4 text-sm font-medium text-signal hover:text-signal-hover">
                Sign in
              </SignInLink>
            )}
          </div>

          <div className="flex items-center lg:hidden">
            <HeaderSearchLink />
            <MobileNavToggle
              groups={navigation.groups}
              name={session?.name ?? null}
              unread={unread}
              signOutAction={signOutAction}
            />
          </div>
        </div>
      </header>
    </>
  )
}
