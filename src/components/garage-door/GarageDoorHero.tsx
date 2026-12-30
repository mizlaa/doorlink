'use client'

import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { GarageDoorScene } from './GarageDoorScene'
import { useDrivenDoor } from './useDrivenDoor'
import { HireIcon, DoorIcon, IdentifyIcon } from '@/components/ui/TaskIcons'
import { RemoteControl } from '@/components/remote/RemoteControl'
import { useDrive } from '@/components/remote/useDrive'
import type { MotionProfile } from '@/lib/motion/profile'
import { FEATURE_3D_V2 } from '@/lib/feature-flags'
import { PortalGarageScene, PortalTravel } from '@/components/doorlink-world/Portal'
import { HOME_LINES, IntroCaption, introSeen, type IntroBusiness } from '@/components/doorlink-world/Intro'
import { unlockVoice } from '@/components/doorlink-world/voice'
import '@/components/doorlink-world/world.css'
import '@/components/xray/xray.css'

// Loaded only when someone enters the experience (or opens the X-ray).
const DoorlinkWorld = lazy(() => import('@/components/doorlink-world/DoorlinkWorld'))
const XRayGarage = lazy(() => import('@/components/xray/XRayGarage'))

const MAIN_TASKS = [
  { href: '/configure', title: 'Design yours', hint: 'Door, gate, fence or shutter', icon: <DoorIcon /> },
  { href: '/request-technician', title: 'Hire a pro', hint: 'Post a job, get quotes', icon: <HireIcon /> },
  { href: '/find', title: 'Find your product', hint: 'Match a make and model', icon: <IdentifyIcon /> },
]

export function GarageDoorHero({
  poweredBy,
  profile,
  businesses = [],
}: {
  poweredBy: string | null
  /** How the previewed door moves, for the handset. */
  profile: MotionProfile
  businesses?: IntroBusiness[]
}) {
  const drive = useDrive(profile)

  // Experience state (used only when the 3D flag is on).
  const [xray, setXray] = useState(false)
  const [world, setWorld] = useState(false)
  const [trip, setTrip] = useState<DOMRect | null>(null)
  const [tripFull, setTripFull] = useState(false)
  const [worldReady, setWorldReady] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const sim = useRef<HTMLDivElement>(null)
  const [playIntro, setPlayIntro] = useState(false)
  const [homeLine, setHomeLine] = useState(-1)
  const homeTimers = useRef<number[]>([])
  useEffect(() => () => homeTimers.current.forEach(clearTimeout), [])

  const { progress, isDragging, dragHandlers } = useDrivenDoor(drive)

  // Scene 1 captions appear as the door rises, on a first visit only.
  useEffect(() => {
    if (!FEATURE_3D_V2 || homeLine >= 0 || progress < 0.04 || introSeen()) return
    setHomeLine(0)
    homeTimers.current = [window.setTimeout(() => setHomeLine(1), 2300), window.setTimeout(() => setHomeLine(2), 4800)]
  }, [progress > 0.04]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch the world's code while the door is still rising, so entering is instant.
  useEffect(() => {
    if (FEATURE_3D_V2 && progress > 0.15) void import('@/components/doorlink-world/DoorlinkWorld')
  }, [progress > 0.15]) // eslint-disable-line react-hooks/exhaustive-deps

  const enter = () => {
    unlockVoice()
    setPlayIntro(!introSeen())
    const frame = document.querySelector('.garage-door-opening')
    setWorldReady(false)
    setRevealed(false)
    setTripFull(false)
    if (frame) setTrip(frame.getBoundingClientRect())
    else setTripFull(true)
    setWorld(true)
  }

  const leave = () => {
    setWorld(false)
    setTrip(null)
    setRevealed(false)
  }

  const fullyOpen = progress >= 0.999 && !isDragging

  return (
    <section className="garage-door-hero">
      <div className="garage-door-hero-inner">
        <div className="garage-door-hero-copy">
          <div>
            <h1>
              Everything for your door.
              <span>One connected system.</span>
            </h1>
            <p className="garage-door-hero-lede">Design it, compare prices and book a local pro.</p>
          </div>
          <ul className="garage-door-tasks">
            {MAIN_TASKS.map((task, index) => (
              <li key={task.href}>
                <Link href={task.href} className="garage-door-task" data-lead={index === 0 ? '' : undefined}>
                  <span className="garage-door-task-icon">{task.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{task.title}</span>
                    <span className="garage-door-task-hint">{task.hint}</span>
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="garage-door-sim" ref={sim}>
          {/* The invite and captions sit over the photo, never over the remote below it. */}
          <div className="relative">
            {FEATURE_3D_V2 ? (
              <PortalGarageScene
                progress={progress}
                isDragging={isDragging}
                dragHandlers={dragHandlers}
                poweredBy={poweredBy}
                paused={world || xray}
              />
            ) : (
              <GarageDoorScene
                progress={progress}
                isDragging={isDragging}
                dragHandlers={dragHandlers}
                poweredBy={poweredBy}
              />
            )}
            {FEATURE_3D_V2 && homeLine >= 0 && progress >= 0.04 && !world && (
              <IntroCaption text={HOME_LINES[homeLine]} scene={0} placement="hero" />
            )}
            {FEATURE_3D_V2 && fullyOpen && !xray && !world && (
              <div className="portal-invite">
                <p className="portal-invite-title">YOUR WORLD. YOUR DESIGN.</p>
                <button type="button" className="portal-invite-button" onClick={enter}>
                  Enter Doorlink
                </button>
                <button type="button" className="portal-invite-link" onClick={() => setXray(true)}>
                  or X-ray this garage door
                </button>
              </div>
            )}
          </div>
          <RemoteControl drive={drive} profile={profile} variant="bar" className="garage-door-remote" />
          <p className="garage-door-note">Preview only. Not connected to a real motor. You can drag the door too.</p>
        </div>
      </div>

      {FEATURE_3D_V2 && xray && (
        <Suspense fallback={<div className="xray-root"><div className="xray-loading">Preparing the X-ray view…</div></div>}>
          <XRayGarage onExit={() => setXray(false)} />
        </Suspense>
      )}
      {FEATURE_3D_V2 && world && tripFull && (
        <Suspense fallback={null}>
          <DoorlinkWorld
            onExit={leave}
            arrival
            revealed={revealed || !trip}
            intro={playIntro}
            businesses={businesses}
            onSceneReady={() => setWorldReady(true)}
          />
        </Suspense>
      )}
      {FEATURE_3D_V2 && world && trip && !revealed && (
        <IntroCaption text={playIntro ? HOME_LINES[Math.max(homeLine, 2)] : 'Arriving in Doorlink…'} scene={0} placement="fixed" />
      )}
      {FEATURE_3D_V2 && world && trip && !revealed && (
        <PortalTravel
          from={trip}
          sim={sim.current}
          ready={worldReady}
          onFull={() => setTripFull(true)}
          onDone={() => setRevealed(true)}
        />
      )}
    </section>
  )
}
