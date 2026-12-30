'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Preview } from '@/lib/configurator/look-v2'
import { GarageDoorFallback } from '@/components/three/GarageDoorFallback'
import { GatePreviewFallback } from '@/components/three/GatePreviewFallback'
import { supportsThreeWebGL } from '@/components/three/webgl'
import { useSceneTextures } from '@/components/three-v2/assets'
import { useHouseMaterials } from '@/components/three-v2/materials'
import { Landscape } from '@/components/three-v2/Landscape'
import { Interior } from '@/components/three-v2/Interior'
import { RollerDoor, SectionalDoor, TiltDoor, type Drive } from '@/components/three-v2/Doors'
import { doorMetres, type DoorLook } from '@/components/three-v2/GarageScene'
import { GateScene } from '@/components/three-v2/GateScene'
import { Stage } from '@/components/three-v2/Stage'
import { CameraBus, type CameraView } from '@/components/three-v2/CameraRig'
import { detectTier, TIERS, type Tier } from '@/components/three-v2/quality'
import { RestContext, wakeFrames, wakeShadows } from '@/components/three-v2/shadows'
import { ModernHome, modernLayout } from './ModernHome'
import type { MotionDrive } from '@/lib/motion/drive'
import { useDriveSnapshot } from '@/components/remote/useDrive'
import { DesignerRig, RigBus, type ViewMode } from './DesignerRig'
import { garageFraming, gateFraming } from './framing'

export { RigBus, type ViewMode } from './DesignerRig'

/**
 * The designer's viewer: the customer's design on a house, in 3D or as a
 * 2D front elevation. One scene serves both modes, so what is selected is
 * what is drawn in either.
 */

const PLACEHOLDER_VIEWS: Record<string, CameraView> = { angle: { position: [3, 2, 11], target: [0, 1.2, 0] } }

function GarageContents({ look, isOpen, drive, tier }: { look: DoorLook; isOpen: boolean; drive?: Drive; tier: Tier }) {
  const textures = useSceneTextures()
  const m = useHouseMaterials(textures)
  const settings = TIERS[tier]
  const { W, H } = doorMetres(look)
  const layout = useMemo(() => modernLayout(W, H), [W, H])
  const Door = look.kind === 'roller' ? RollerDoor : look.kind === 'tilt' ? TiltDoor : SectionalDoor
  return (
    <group>
      <ModernHome layout={layout} m={m} />
      <Interior layout={layout} m={m} />
      <Landscape layout={layout} m={m} tufts={settings.grassTufts} foliageShadows={settings.foliageShadows} bins={false} letterbox={false} />
      <Door key={look.kind} look={look} W={W} H={H} isOpen={isOpen} drive={drive} t={textures} m={m} />
    </group>
  )
}

const GarageView = memo(function GarageView({
  look,
  isOpen,
  drive,
  mode,
  rigBus,
  tier,
  maxTier,
  onTier,
  paused,
  onReady,
}: {
  look: DoorLook
  isOpen: boolean
  drive?: Drive
  mode: ViewMode
  rigBus: RigBus
  tier: Tier
  maxTier: Tier
  onTier: (tier: Tier) => void
  paused: boolean
  onReady: () => void
}) {
  const { W, H } = doorMetres(look)
  const stageBus = useMemo(() => new CameraBus(), [])
  const framing = useMemo(() => garageFraming(W, H), [W, H])
  return (
    <Stage
      tier={tier}
      maxTier={maxTier}
      onTier={onTier}
      paused={paused}
      bus={stageBus}
      views={PLACEHOLDER_VIEWS}
      initialView="angle"
      minDistance={3}
      maxDistance={40}
      shadowSpan={17}
      onReady={onReady}
      rig={<DesignerRig mode={mode} framing={framing} bus={rigBus} />}
    >
      <GarageContents look={look} isOpen={isOpen} drive={drive} tier={tier} />
    </Stage>
  )
})

/** Without WebGL: the drawn preview, moved by the same drive. */
function DrawnFallback({ preview, drive }: { preview: Preview; drive: MotionDrive }) {
  const { percent } = useDriveSnapshot(drive)
  const isOpen = percent > 50
  const onToggle = isOpen ? drive.close : drive.open
  return preview.scene === 'garage' ? (
    <GarageDoorFallback isOpen={isOpen} progress={percent / 100} onToggle={onToggle} look={preview.look} showControls={false} />
  ) : (
    <GatePreviewFallback look={preview.look} isOpen={isOpen} progress={percent / 100} onToggle={onToggle} />
  )
}

export const DesignerScene = memo(function DesignerScene({
  preview,
  drive,
  mode,
  rigBus,
}: {
  preview: Preview
  drive: MotionDrive
  mode: ViewMode
  rigBus: RigBus
}) {
  const [supported, setSupported] = useState<boolean | null>(null)
  const maxTier = useMemo<Tier>(() => detectTier(), [])
  const [tier, setTier] = useState<Tier>(maxTier)
  const [visible, setVisible] = useState(true)
  const [ready, setReady] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)
  const gateBus = useMemo(() => new CameraBus(), [])

  useEffect(() => {
    setSupported(supportsThreeWebGL())
  }, [])

  // Stop rendering when the viewer is scrolled away or the tab is hidden.
  useEffect(() => {
    const el = wrapper.current
    if (!el) return
    let onScreen = true
    const update = () => setVisible(onScreen && document.visibilityState === 'visible')
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      update()
    })
    observer.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [supported])

  // The viewer rests when nothing moves. The remote, a change to the design,
  // the 2D/3D switch and the zoom buttons all wake it.
  useEffect(() => drive.subscribe(() => wakeShadows(1500)), [drive])
  useEffect(() => wakeShadows(3000), [preview])
  useEffect(() => wakeFrames(3000), [mode])
  useEffect(() => rigBus.listen(() => wakeFrames(3000)), [rigBus])

  const markReady = useCallback(() => {
    wakeShadows(3000)
    setReady(true)
  }, [])
  const scene = preview.scene
  useEffect(() => {
    setReady(false)
  }, [scene])

  if (supported === false) {
    return (
      <div ref={wrapper} className="dz-scene-fallback">
        <DrawnFallback preview={preview} drive={drive} />
      </div>
    )
  }

  return (
    <div ref={wrapper} className="dz-scene" data-ready={ready ? 'true' : 'false'} data-mode={mode}>
      <RestContext.Provider value={true}>
        {supported &&
        (preview.scene === 'garage' ? (
          <GarageView
            look={preview.look}
            isOpen={false} drive={drive}
            mode={mode}
            rigBus={rigBus}
            tier={tier}
            maxTier={maxTier}
            onTier={setTier}
            paused={!visible}
            onReady={markReady}
          />
        ) : (
          <GateScene
            isOpen={false} drive={drive}
            look={preview.look}
            bus={gateBus}
            rig={<DesignerRig mode={mode} framing={gateFraming(preview.look)} bus={rigBus} />}
            flat={mode === '2d'}
            tier={tier}
            maxTier={maxTier}
            onTier={setTier}
            paused={!visible}
            onReady={markReady}
          />
        ))}
      </RestContext.Provider>
      {!ready && (
        <div className="dz-scene-loading" role="status">
          <span className="dz-scene-loading-dot" /> Loading your home…
        </div>
      )}
    </div>
  )
})
