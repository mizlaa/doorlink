import type { ReactNode } from 'react'
import type { NavIcon as NavIconName } from '@/lib/navigation'

function HomeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M4 10.5 11 4l7 6.5M6 9v8h10V9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BagIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path d="M6 8h10l-1 10H7L6 8Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 8V6a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function UserIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <circle cx="11" cy="7.5" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4.5 18c1.2-3 4-4.5 6.5-4.5s5.3 1.5 6.5 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function BookIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10v14H5.5A1.5 1.5 0 0 1 4 16.5v-11Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M18 5.5A1.5 1.5 0 0 0 16.5 4H12v14h4.5a1.5 1.5 0 0 0 1.5-1.5v-11Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function JobIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <rect x="3.5" y="7.5" width="15" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M8.5 7.5V6a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 13.5 6v1.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M3.5 11.5h15" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

/** A door with a pencil across it: draw your own. */
function DesignIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M12 4H5.5A1.5 1.5 0 0 0 4 5.5V18h13v-5.5M4 9h5M4 13h3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m10.5 12.5.6-2.6L16.7 4a1.4 1.4 0 0 1 2 2L13 11.9l-2.5.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SpannerIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M17.6 6.6 14.9 9.3l-2.2-2.2 2.7-2.7a4.5 4.5 0 0 0-5.7 5.7L4.4 15.4a1.56 1.56 0 0 0 2.2 2.2l5.3-5.3a4.5 4.5 0 0 0 5.7-5.7Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const ICONS: Record<NavIconName, ReactNode> = {
  home: <HomeIcon />,
  design: <DesignIcon />,
  hire: <SpannerIcon />,
  work: <JobIcon />,
  shop: <BagIcon />,
  manuals: <BookIcon />,
  account: <UserIcon />,
}

export function NavIcon({ name }: { name: NavIconName }) {
  return ICONS[name]
}
