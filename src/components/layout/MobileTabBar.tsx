import { loadNavigation } from './load-navigation'
import { TabBarLinks } from './TabBarLinks'

// A persistent bottom tab bar, the pattern people expect from an installed
// app rather than a website. The menu still covers everything else; this
// surfaces the five places worth one tap. Hidden at the sm breakpoint,
// where the header's own navigation takes over.
export async function MobileTabBar() {
  const { navigation } = await loadNavigation()
  return <TabBarLinks tabs={navigation.tabs} />
}
