'use client'

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { leafPosition } from '@/lib/motion/leaves'
import { SceneMaterialsProvider } from '@/components/three/SceneMaterials'
import { useSceneTextures as usePbrTextures } from './assets'
import { CameraBus, type CameraView, type ViewName } from './CameraRig'
import { Dimension, LABEL_HEIGHT, metres } from './Dimensions'
import type { Drive } from './Doors'
import { armFor, armPose, FULL_SWING, insideFace, LEAF_DEPTH, onLeaf, ramFor, type Point } from './gateLinkage'
import { FENCE_POST, gateLayout, PILLAR } from './gateLayout'
import { FenceRun, PANEL_DEPTH, panelParts, part, Parts, Pillar, useGateHardware, usePanelMaterial, type GateHardware } from './gateParts'
import { NeighbourHouse } from './House'
import { ColorbondFence } from './Landscape'
import { useHouseMaterials, type HouseMaterials } from './materials'
import { MergeStatic } from './merge'
import { rodAt } from './mesh'
import type { Tier } from './quality'
import { wakeFrames } from './shadows'
import { shutterLayout } from './shutterLayout'
import { Shutter, ShutterSurroundings } from './ShutterScene'
import { Stage } from './Stage'
import { FarSide, Street } from './Street'

export { FenceRun, Pillar, usePanelMaterial } from './gateParts'

/**
 * Gates, fences and shutters, drawn at real size in metres.
 *
 * The garage scene scales a nominal door to fit a fixed house; here the
 * size *is* the design (a 4 m sliding gate and a 1 m pedestrian gate are
 * different products, not one product zoomed), so the geometry is built
 * from the specified millimetres and the camera backs off to fit.
 *
 * The camera stands on the property side (+z), because that is where the
 * motor, track and hinges are: a gate seen from the street is just its
 * infill. Motors are drawn generically on purpose. The shortlist next to
 * the preview names real models; drawing one of them would imply a
 * product the customer has not chosen.
 */

/** Window and shop shutters share the wall-and-curtain scene. */
function isShutterKind(kind: GateKind): boolean {
  return kind === 'shutter' || kind === 'shop'
}

export type GateKind = 'sliding' | 'swing' | 'pedestrian' | 'fence' | 'shutter' | 'shop'

export type GateInfill = 'slats' | 'spaced-slats' | 'pickets' | 'solid'
export type SwingMotorStyle = 'ram' | 'arm' | 'underground'

export interface GateLook {
  kind: GateKind
  widthM: number
  heightM: number
  color: string
  hardwareColor: string
  finish?: string
  roughness: number
  metalness: number
  infill: GateInfill
  leaves: 1 | 2
  /** Swing leaves open towards the street, away from the viewer, instead of into the property. */
  opensOut?: boolean
  /** A sliding gate runs back to the left instead of the right, seen from inside the property (the way it is drawn). */
  slidesLeft?: boolean
  swingMotor: SwingMotorStyle
  motorised: boolean
  /** Shutter slat height, metres. */
  slatM: number
}

const GROUND_CLEARANCE = 0.06

/** A cylinder standing up (or turned to face along z), centred on a point. */
function post(radius: number, length: number, x: number, y: number, z: number, along: 'y' | 'z' = 'y', sides = 14): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius, length, sides)
  if (along === 'z') g.rotateX(Math.PI / 2)
  return g.translate(x, y, z)
}

/** A pair of safety beams facing each other across the opening, about half a metre up. */
function PhotoBeams({ width, z, hardware }: { width: number; z: number; hardware: GateHardware }) {
  const y = 0.5
  return (
    <>
      <Parts material={hardware.dark} deps={[width, z]} make={() => [-1, 1].map((s) => part([0.032, 0.11, 0.045], [s * (width / 2 - 0.016), y, z]))} />
      <Parts material={hardware.lens} castShadow={false} deps={[width, z]} make={() => [-1, 1].map((s) => rodAt(0.014, 0.003, s * (width / 2 - 0.033), y + 0.02, z, 14))} />
    </>
  )
}

// ----------------------------------------------------------- sliding

/** Tooth spacing of the rack and the pinion that drives it. */
const TOOTH = 0.0188
const TEETH = 12
const PINION = (TOOTH * TEETH) / (2 * Math.PI)
const RACK_Y = 0.172

/** A toothed rack: a bar with its teeth pointing down. */
function rackParts(length: number, z: number): THREE.BufferGeometry[] {
  const count = Math.floor(length / TOOTH)
  const depth = 0.022
  const top = RACK_Y - 0.012
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const face = (points: Array<[number, number, number]>, n: [number, number, number]) => {
    for (const p of points) {
      position.push(...p)
      normal.push(...n)
      uv.push(0, 0)
    }
  }
  for (let i = 0; i < count; i++) {
    const a = i * TOOTH + TOOTH * 0.15
    const b = a + TOOTH * 0.7
    const c = (a + b) / 2
    const tip = top - 0.011
    // Front face and the two flanks; the back is against the gate.
    face([[a, top, z + depth / 2], [c, tip, z + depth / 2], [b, top, z + depth / 2]], [0, 0, 1])
    face([[a, top, z - depth / 2], [c, tip, z - depth / 2], [c, tip, z + depth / 2], [a, top, z - depth / 2], [c, tip, z + depth / 2], [a, top, z + depth / 2]], [-0.76, -0.65, 0])
    face([[c, tip, z + depth / 2], [c, tip, z - depth / 2], [b, top, z - depth / 2], [c, tip, z + depth / 2], [b, top, z - depth / 2], [b, top, z + depth / 2]], [0.76, -0.65, 0])
  }
  const teeth = new THREE.BufferGeometry()
  teeth.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  teeth.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  teeth.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return [part([length, 0.024, depth], [length / 2, RACK_Y, z]), teeth]
}

/** The pinion, on its own centre: a hub with straight teeth. */
function pinionParts(): THREE.BufferGeometry[] {
  const parts = [post(PINION - 0.006, 0.026, 0, 0, 0, 'z', 18)]
  for (let i = 0; i < TEETH; i++) parts.push(new THREE.BoxGeometry(0.0085, 0.016, 0.026).translate(0, PINION - 0.004, 0).rotateZ((i / TEETH) * Math.PI * 2))
  return parts
}

export function SlidingGate({ look, isOpen, drive, material }: { look: GateLook; isOpen: boolean; drive?: Drive; material: THREE.Material }) {
  const { widthM: w, heightM: h } = look
  const hardware = useGateHardware(look.hardwareColor)
  const leaf = useRef<THREE.Group>(null)
  const pinion = useRef<THREE.Group>(null)
  const progress = useRef(0)
  const leafWidth = w + 0.15
  // The leaf runs just behind the pillars.
  const z = 0.32
  const run = w + 0.1
  const motorX = w / 2 + 0.45
  const rackZ = z + PANEL_DEPTH / 2 + 0.012
  const pinionY = RACK_Y - 0.012 - 0.008 - PINION
  const guideX = w / 2 + 0.12
  // Where the leaf's leading and trailing edges come to rest.
  const shut = -w / 2 - 0.05
  const parked = shut + run + leafWidth

  useFrame((_, delta) => {
    if (!leaf.current) return
    progress.current = drive ? drive.position : THREE.MathUtils.damp(progress.current, isOpen ? 1 : 0, 1.1, delta)
    const travel = progress.current * run
    leaf.current.position.x = shut + travel
    // The pinion turns exactly as far as the rack passes over it.
    if (pinion.current) pinion.current.rotation.z = -travel / PINION
  })

  return (
    <group>
      <group ref={leaf} position={[shut, 0, z]}>
        <Parts material={material} deps={[leafWidth, h, look.infill]} make={() => panelParts(leafWidth, h - GROUND_CLEARANCE, look.infill, true, 0, GROUND_CLEARANCE)} />
        {/* Grooved wheels let into the bottom rail. */}
        <Parts
          material={hardware.steel}
          deps={[leafWidth]}
          make={() =>
            [0.35, leafWidth - 0.35].flatMap((x) => [post(0.036, 0.014, x, 0.05, 0.009, 'z', 18), post(0.036, 0.014, x, 0.05, -0.009, 'z', 18), part([0.13, 0.03, 0.062], [x, 0.082, 0])])
          }
        />
        {look.motorised && <Parts material={hardware.dark} deps={[leafWidth]} make={() => rackParts(leafWidth - 0.04, rackZ - z)} position={[0.02, 0, 0]} />}
      </group>

      {/* Track, guide post and bracket, the catch on the closing pillar, and a stop at each end. */}
      <Parts
        material={hardware.steel}
        deps={[w, h]}
        make={() => {
          const from = shut - 0.12
          const to = parked + 0.16
          const track = to - from
          const catchY = GROUND_CLEARANCE + (h - GROUND_CLEARANCE) * 0.55
          return [
            part([track, 0.006, 0.07], [(from + to) / 2, 0.015, z]),
            rodAt(0.009, track, (from + to) / 2, 0.021, z, 8),
            // End stops.
            ...[shut - 0.055, parked + 0.055].flatMap((x) => [part([0.05, 0.15, 0.06], [x, 0.085, z]), part([0.1, 0.012, 0.1], [x, 0.02, z])]),
            // Guide post, with an arm over the top rail carrying the rollers.
            part([0.06, h + 0.07, 0.06], [guideX, (h + 0.07) / 2, z + 0.15]),
            part([0.16, 0.012, 0.03], [guideX, 0.022, z + 0.15]),
            part([0.12, 0.012, 0.26], [guideX, h + 0.045, z + 0.05]),
            ...[-1, 1].map((s) => post(0.007, 0.06, guideX, h + 0.015, z + s * (PANEL_DEPTH / 2 + 0.021), 'y', 8)),
            // The catch: a cup the leading edge slides into, on a bracket off the pillar.
            part([0.012, 0.16, 0.11], [shut - 0.012, catchY, z]),
            ...[-1, 1].map((s) => part([0.07, 0.16, 0.008], [shut + 0.017, catchY, z + s * 0.045])),
            part([0.05, 0.1, z - 0.045 - PILLAR / 2], [shut - 0.02, catchY, (z - 0.045 + PILLAR / 2) / 2]),
          ]
        }}
      />
      {/* Nylon rollers either side of the top rail, and the stops' bumpers. */}
      <Parts material={hardware.nylon} deps={[h, guideX]} make={() => [-1, 1].map((s) => post(0.02, 0.045, guideX, h - 0.022, z + s * (PANEL_DEPTH / 2 + 0.021), 'y', 16))} />
      <Parts material={hardware.rubber} deps={[shut, parked]} make={() => [part([0.028, 0.05, 0.05], [shut - 0.016, 0.12, z]), part([0.028, 0.05, 0.05], [parked + 0.016, 0.12, z])]} />

      {look.motorised && (
        <>
          <Parts
            material={hardware.pad}
            deps={[motorX]}
            make={() => [part([0.5, 0.05, 0.34], [motorX, 0.02, z + 0.22])]}
          />
          <Parts
            material={hardware.dark}
            deps={[motorX]}
            make={() => [
              part([0.34, 0.014, 0.24], [motorX, 0.052, z + 0.21]),
              // Shaft from the gearbox to the pinion, and the release cover on the front.
              post(0.012, 0.08, motorX, pinionY, z + 0.08, 'z', 12),
              part([0.12, 0.07, 0.008], [motorX, 0.14, z + 0.302]),
            ]}
          />
          <Parts material={hardware.motor} deps={[motorX]} make={() => [new RoundedBoxGeometry(0.29, 0.3, 0.2, 3, 0.03).translate(motorX, 0.21, z + 0.2)]} />
          <Parts material={hardware.led} castShadow={false} deps={[motorX]} make={() => [post(0.008, 0.004, motorX, 0.29, z + 0.301, 'z')]} />
          <group ref={pinion} position={[motorX, pinionY, rackZ]}>
            <Parts material={hardware.steel} deps={[]} make={pinionParts} />
          </group>
          <PhotoBeams width={w} z={0.05} hardware={hardware} />
        </>
      )}
    </group>
  )
}

// ------------------------------------------------------------- swing

const UP = new THREE.Vector3(0, 1, 0)
const heading = new THREE.Vector3()

/** Turns a rigid part (built along +y from its own origin) to point from one place to another, level. */
function aim(object: THREE.Object3D, from: Point, to: Point, side: number) {
  heading.set(side * (to.x - from.x), 0, to.z - from.z).normalize()
  object.quaternion.setFromUnitVectors(UP, heading)
}

function Leaf({
  hingeX,
  width,
  side,
  look,
  isOpen,
  drive,
  pair,
  material,
  hardware,
  leafZ,
  backZ,
}: {
  hingeX: number
  width: number
  /** 1 for a leaf hung on the left, -1 on the right (its mirror image). */
  side: 1 | -1
  look: GateLook
  isOpen: boolean
  drive?: Drive
  /** One of two leaves that meet in the middle. */
  pair: boolean
  material: THREE.Material
  hardware: GateHardware
  /** Middle of the closed leaf, and the property face of the post it hangs on. */
  leafZ: number
  backZ: number
}) {
  const out = !!look.opensOut
  const h = look.heightM - GROUND_CLEARANCE
  // The hinge line is on the face the leaf turns towards, so it clears the pillar as it opens.
  const hingeZ = leafZ + (LEAF_DEPTH / 2) * (out ? -1 : 1)
  const inside = insideFace(out)
  const middle = inside - LEAF_DEPTH / 2
  const mountY = Math.min(0.75, h * 0.45)
  const motor = look.motorised ? look.swingMotor : null
  const onPosts = look.kind === 'pedestrian'

  const group = useRef<THREE.Group>(null)
  const ramBody = useRef<THREE.Group>(null)
  const ramRod = useRef<THREE.Group>(null)
  const armA = useRef<THREE.Group>(null)
  const armB = useRef<THREE.Group>(null)
  const progress = useRef(0)

  const ram = useMemo(() => ramFor(width, out), [width, out])
  const back = backZ - hingeZ
  const arm = useMemo(() => armFor(width, out, { x: onPosts ? -0.15 : -0.2, z: back + 0.15 }), [width, out, back, onPosts])

  useFrame((_, delta) => {
    const leaf = group.current
    if (!leaf) return
    const travel = drive ? drive.position : THREE.MathUtils.damp(progress.current, isOpen ? 1 : 0, 1.3, delta)
    progress.current = travel
    const angle = (pair ? leafPosition(travel, side === 1 ? 'first' : 'second') : travel) * FULL_SWING
    leaf.rotation.y = -side * angle * (out ? -1 : 1)

    if (motor === 'ram' && ramBody.current && ramRod.current) {
      const attach = onLeaf(ram.along, ram.off, angle, out)
      aim(ramBody.current, ram.bracket, attach, side)
      ramRod.current.quaternion.copy(ramBody.current.quaternion)
      ramRod.current.position.set(side * attach.x, 0, attach.z)
    }
    if (motor === 'arm' && armA.current && armB.current) {
      const { attach, elbow } = armPose(arm, angle, out)
      aim(armA.current, arm.pivot, elbow, side)
      armB.current.position.set(side * elbow.x, 0, elbow.z)
      aim(armB.current, elbow, attach, side)
    }
  })

  const sx = (x: number) => side * x
  // Brackets reach from the post's property face to wherever the motor is held.
  const held = motor === 'ram' ? ram.bracket : arm.pivot

  return (
    <group position={[hingeX, 0, hingeZ]}>
      <group ref={group} position={[0, GROUND_CLEARANCE, 0]}>
        <Parts
          material={material}
          deps={[width, h, look.infill, side, middle, pair]}
          make={() => [
            ...panelParts(width, h, look.infill, true, side === 1 ? 0 : -width, 0, middle),
            // On a pair, the leaf that opens first carries a strip over the join.
            ...(pair && side === 1 ? [part([0.05, h - 0.02, 0.005], [width + 0.008, h / 2, out ? inside - LEAF_DEPTH - 0.003 : inside + 0.003])] : []),
          ]}
        />
        <Parts
          material={hardware.finish}
          deps={[width, h, side, inside, out]}
          make={() => {
            const y = Math.min(1.05, h * 0.55)
            const edge = sx(width - 0.075)
            const outer = inside - LEAF_DEPTH
            return [
              // Hinges: a knuckle on the pin with a strap onto the leaf's stile.
              ...[0.25, h - 0.25].flatMap((at) => [
                post(0.017, 0.11, 0, at, out ? -0.006 : 0.006, 'y', 12),
                part([0.11, 0.05, 0.007], [sx(0.055), at, out ? outer - 0.004 : inside + 0.004]),
              ]),
              // Latch plate and a lever on both faces.
              part([0.04, 0.16, 0.008], [edge, y, inside + 0.004]),
              part([0.04, 0.16, 0.008], [edge, y, outer - 0.004]),
              ...[inside + 0.035, outer - 0.035].flatMap((z) => [post(0.008, 0.06, edge, y + 0.03, z - Math.sign(z - middle) * 0.02, 'z', 10), part([0.11, 0.018, 0.012], [edge - sx(0.045), y + 0.03, z])]),
            ]
          }}
        />
        {(motor === 'ram' || motor === 'arm') && (
          <Parts
            material={hardware.steel}
            deps={[motor, ram, arm, side, inside, mountY]}
            make={() => {
              const [along, off] = motor === 'ram' ? [ram.along, ram.off] : [arm.along, arm.off]
              const y = mountY - GROUND_CLEARANCE
              return [part([0.09, 0.09, 0.008], [sx(along), y, inside + 0.004]), part([0.03, 0.05, off - inside], [sx(along), y, (inside + off) / 2]), post(0.011, 0.075, sx(along), y, off, 'y', 10)]
            }}
          />
        )}
      </group>

      {motor === 'ram' && (
        <>
          <Parts
            material={hardware.steel}
            deps={[ram, side, mountY, back]}
            make={() => {
              const { x, z } = ram.bracket
              const parts = [post(0.012, 0.13, sx(x), mountY, z, 'y', 10)]
              // Opening in, the bracket stands off the back of the post; opening out, off its face in the opening.
              if (out && !onPosts) parts.push(part([x + 0.02, 0.014, 0.08], [sx(x / 2), mountY - 0.055, z]), part([0.012, 0.16, 0.12], [sx(-0.004), mountY, z]))
              else parts.push(part([out ? x + 0.08 : 0.07, 0.014, z - back + 0.03], [sx(out ? (x - 0.05) / 2 : x), mountY - 0.055, (z + back + 0.03) / 2]), part([onPosts ? 0.08 : 0.12, 0.16, 0.01], [sx(onPosts ? -0.06 : -0.12), mountY, back + 0.005]))
              return parts
            }}
          />
          <group ref={ramBody} position={[sx(ram.bracket.x), mountY, ram.bracket.z]}>
            <Parts material={hardware.motor} deps={[ram.body]} make={() => [post(0.034, ram.body * 0.62, 0, ram.body * 0.69, 0, 'y', 18), post(0.043, ram.body * 0.38, 0, ram.body * 0.19, 0, 'y', 18)]} />
            <Parts material={hardware.dark} deps={[ram.body]} make={() => [post(0.036, 0.02, 0, ram.body - 0.01, 0, 'y', 18), post(0.0445, 0.012, 0, ram.body * 0.38, 0, 'y', 18)]} />
          </group>
          {/* A rod of fixed length that slides in the body, held at the leaf. */}
          <group position={[0, mountY, 0]}>
            <group ref={ramRod}>
              <Parts material={hardware.rod} deps={[ram.rod]} make={() => [post(0.012, ram.rod, 0, -ram.rod / 2, 0, 'y', 12)]} />
            </group>
          </group>
        </>
      )}

      {motor === 'arm' && (
        <>
          <Parts
            material={hardware.motor}
            deps={[arm, side, mountY]}
            make={() => [new RoundedBoxGeometry(0.24, 0.3, 0.18, 3, 0.028).translate(sx(held.x), mountY + 0.2, held.z)]}
          />
          <Parts
            material={hardware.dark}
            deps={[arm, side, mountY, back]}
            make={() => [
              // Wall plate, standing the housing off the post, and the output shaft under it.
              part([onPosts ? 0.1 : 0.2, 0.26, held.z - 0.09 - back + 0.01], [sx(onPosts ? -0.06 : held.x), mountY + 0.2, (held.z - 0.08 + back) / 2]),
              post(0.022, 0.09, sx(held.x), mountY + 0.02, held.z, 'y', 14),
            ]}
          />
          {(
            [
              [armA, arm.first, held, 0.012],
              [armB, arm.second, held, -0.012],
            ] as const
          ).map(([ref, length, at, lift], i) => (
            <group key={i} position={[0, mountY + lift, 0]}>
              <group ref={ref} position={[sx(at.x), 0, at.z]}>
                {/* Flat bar: upright in section, so it shows from the side, with a pin at the end. */}
                <Parts material={hardware.steel} deps={[length]} make={() => [new THREE.BoxGeometry(0.035, length, 0.02).translate(0, length / 2, 0), new THREE.CylinderGeometry(0.02, 0.02, 0.046, 12).rotateX(Math.PI / 2).translate(0, length, 0)]} />
              </group>
            </group>
          ))}
        </>
      )}

      {motor === 'underground' && (
        // The foundation box lid under the hinge, and the shoe the leaf stands in, are all that shows.
        <Parts material={hardware.dark} deps={[side]} make={() => [part([0.42, 0.012, 0.34], [sx(0.13), 0.021, 0]), part([0.05, 0.05, 0.05], [sx(0.03), 0.045, 0])]} />
      )}
    </group>
  )
}

export function SwingGate({ look, isOpen, drive, material, posts }: { look: GateLook; isOpen: boolean; drive?: Drive; material: THREE.Material; posts: boolean }) {
  const hardware = useGateHardware(look.hardwareColor)
  const w = look.widthM
  const leaves = look.kind === 'pedestrian' ? 1 : look.leaves
  const gap = 0.02
  const leafWidth = w / leaves - gap
  const out = !!look.opensOut
  const backZ = posts ? 0.05 : PILLAR / 2
  // Hung near the face the leaves open towards, so they fold back clear of the posts.
  const leafZ = (posts ? 0.07 : PILLAR / 2 - 0.06) * (out ? -1 : 1)
  const shared = { width: leafWidth, look, isOpen, drive, material, hardware, leafZ, backZ, pair: leaves === 2 }
  return (
    <group>
      <Leaf hingeX={-w / 2 + gap / 2} side={1} {...shared} />
      {leaves === 2 && <Leaf hingeX={w / 2 - gap / 2} side={-1} {...shared} />}
      {/* What the closed leaves come up against: a stop in the ground where two meet, a strip on the post for one. */}
      <Parts
        material={leaves === 2 ? hardware.steel : material}
        deps={[w, leaves, leafZ, out, look.heightM]}
        make={() => {
          const z = leafZ + (out ? 1 : -1) * (LEAF_DEPTH / 2 + 0.012)
          return leaves === 2 ? [part([0.12, 0.09, 0.016], [0, 0.06, z]), part([0.14, 0.012, 0.09], [0, 0.021, z + (out ? 0.03 : -0.03)])] : [part([0.03, look.heightM * 0.7, 0.012], [w / 2 - 0.012, look.heightM * 0.5, z])]
        }}
      />
      {look.motorised && <PhotoBeams width={w} z={posts ? (out ? 0.02 : -0.02) : out ? 0.0 : -0.1} hardware={hardware} />}
    </group>
  )
}

// ------------------------------------------------------------ layout

const GateLayoutView = memo(function GateLayoutView({ look, m, drawing, children }: { look: GateLook; m: HouseMaterials; drawing: boolean; children?: ReactNode }) {
  const material = usePanelMaterial(look)
  const { widthM: w, heightM: h, kind } = look
  const l = gateLayout(look)

  if (kind === 'fence') {
    return (
      <group>
        <FenceRun fromX={-w / 2} toX={w / 2} height={h} look={look} material={material} />
        <MergeStatic bakeKey={`${w}:${l.half}:${l.depth}:${m.fenceSheet.uuid}`}>
          {/* Plain neighbour-style fencing either side of a short run, so the new section stands out. */}
          {l.half > w / 2 && (
            <>
              <ColorbondFence from={[-l.half, 0]} to={[-w / 2 - 0.06, 0]} m={m} />
              <ColorbondFence from={[w / 2 + 0.06, 0]} to={[l.half, 0]} m={m} />
            </>
          )}
        </MergeStatic>
        {/* No shadows from these: on a short run they would fall right across it. Seen end on in 2D, they are left out. */}
        <group visible={!drawing}>
          <MergeStatic bakeKey={`${l.half}:${l.depth}:${m.fenceSheet.uuid}`}>
            <SideFences half={l.half} depth={l.depth} m={m} cast={false} />
          </MergeStatic>
        </group>
        <OwnHouse half={l.half} depth={l.depth} m={m} />
      </group>
    )
  }

  const posts = kind === 'pedestrian'
  // Beside a steel gate post the first panel butts straight up to it; beside a pillar it starts with a fence post.
  const start = posts ? l.edge - FENCE_POST / 2 : l.edge
  const run = { height: h, look, material }
  return (
    // Sliding to the left is the whole installation mirrored side to side.
    <group scale={[kind === 'sliding' && look.slidesLeft ? -1 : 1, 1, 1]}>
      {posts ? (
        <Parts
          material={material}
          deps={[l.edge, l.half, h]}
          make={() => [
            ...[-1, 1].flatMap((s) => [part([l.post, h + 0.08, l.post], [s * (w / 2 + l.post / 2), (h + 0.08) / 2, 0]), part([l.post + 0.012, 0.012, l.post + 0.012], [s * (w / 2 + l.post / 2), h + 0.086, 0])]),
            ...[-1, 1].map((s) => part([0.1, h + 0.1, 0.1], [s * (l.half + 0.05), (h + 0.1) / 2, 0])),
          ]}
        />
      ) : (
        <MergeStatic bakeKey={`${w}:${h}:${l.half}`}>
          <Pillar x={-w / 2 - PILLAR / 2} height={h + 0.15} />
          <Pillar x={w / 2 + PILLAR / 2} height={h + 0.15} />
          <Pillar x={-l.half - PILLAR / 2} height={h + 0.15} />
          <Pillar x={l.half + PILLAR / 2} height={h + 0.15} />
        </MergeStatic>
      )}
      {/* The front fence carries on to the side boundaries, so the property is enclosed. */}
      <FenceRun {...run} fromX={-l.edge - l.runs[0]} toX={-start} sharedPost={posts ? 'right' : undefined} />
      <FenceRun {...run} fromX={start} toX={l.edge + l.runs[1]} sharedPost={posts ? 'left' : undefined} />
      <FenceRun {...run} fromX={-l.half} toX={-l.edge - l.runs[0]} sharedPost="right" />
      <FenceRun {...run} fromX={l.edge + l.runs[1]} toX={l.half} sharedPost="left" />
      <MergeStatic bakeKey={`${l.half}:${l.depth}:${m.fenceSheet.uuid}`}>
        <SideFences half={l.half} depth={l.depth} m={m} />
      </MergeStatic>
      <OwnHouse half={l.half} depth={l.depth} m={m} />
      {children}
    </group>
  )
})

/** Colorbond fences running back along both side boundaries. */
function SideFences({ half, depth, m, cast }: { half: number; depth: number; m: HouseMaterials; cast?: boolean }) {
  return (
    <>
      {[-1, 1].map((s) => (
        <ColorbondFence key={s} from={[s * (half + 0.1), 0.12]} to={[s * (half + 0.1), depth]} m={m} cast={cast} />
      ))}
    </>
  )
}

/** The house at the end of the driveway, behind the camera: only the street view sees it. */
function OwnHouse({ half, depth, m }: { half: number; depth: number; m: HouseMaterials }) {
  return (
    <group rotation={[0, Math.PI, 0]} position={[0, 0, depth + 3]}>
      <MergeStatic bakeKey={`${half}:${m.brick.uuid}`}>
        <NeighbourHouse position={[0, 0, 0]} width={Math.min(14, half * 2 - 2)} depth={12} m={m} doorColor="#3d4144" />
      </MergeStatic>
    </group>
  )
}

function Mechanism({ look, isOpen, drive }: { look: GateLook; isOpen: boolean; drive?: Drive }) {
  const material = usePanelMaterial(look)
  if (look.kind === 'sliding') return <SlidingGate look={look} isOpen={isOpen} drive={drive} material={material} />
  return <SwingGate look={look} isOpen={isOpen} drive={drive} material={material} posts={look.kind === 'pedestrian'} />
}

/** Metres in front of the product at which the 2D elevation cuts the ground; inside what the camera draws (framing.ts). */
const SECTION = 3

const LABEL_PX = 24

/** Metres on screen per drawn label height, so the size lines stay readable at any zoom and screen. */
function useLabelScale() {
  const [scale, setScale] = useState(1)
  useFrame(({ camera, size }) => {
    const lens = camera as THREE.PerspectiveCamera
    const perPixel = (2 * Math.tan((lens.fov * Math.PI) / 360) * camera.position.z) / size.height
    const next = (LABEL_PX * perPixel) / LABEL_HEIGHT
    if (Math.abs(next / scale - 1) > 0.15) setScale(next)
  })
  return scale
}

/** The plain sheet behind a 2D gate or fence, and its two dimensions. */
function Elevation({ look }: { look: GateLook }) {
  const { widthM: w, heightM: h, kind } = look
  const scale = useLabelScale()
  const paper = useMemo(() => new THREE.Color('#dfe9f0').multiplyScalar(2.6), [])
  const step = LABEL_HEIGHT * scale
  if (isShutterKind(kind)) {
    const { sill, face, guideW } = shutterLayout(look)
    const below = sill - (sill ? Math.max(0.16, step) : step * 1.3)
    const x = w / 2 + guideW + step
    return (
      <group>
        <Dimension from={[-w / 2, below]} to={[w / 2, below]} z={face} text={metres(w)} scale={scale} />
        <Dimension from={[x, sill]} to={[x, sill + h]} z={face} text={metres(h)} scale={scale} />
      </group>
    )
  }
  const leaves = kind === 'swing' ? look.leaves : 1
  const behind = look.opensOut ? w / leaves + 0.6 : 1.2
  // Beside the opening, on the side nothing slides across.
  const side = kind === 'sliding' && look.slidesLeft ? 1 : -1
  const x = side * (w / 2 + (kind === 'fence' ? step * 1.3 : gateLayout(look).post / 2))
  return (
    <group>
      <mesh position={[0, 20, -behind]}>
        <planeGeometry args={[400, 80]} />
        <meshBasicMaterial color={paper} fog={false} />
      </mesh>
      <Dimension from={[-w / 2, -step * 1.5]} to={[w / 2, -step * 1.5]} z={0} text={metres(w)} scale={scale} />
      <Dimension from={[x, 0]} to={[x, h]} z={0} text={metres(h)} scale={scale} />
    </group>
  )
}

/** True once the camera has settled into the 2D view, so the street does not vanish during the flight there. */
function useSettledFlat(flat: boolean) {
  const [settled, setSettled] = useState(flat)
  useEffect(() => {
    if (!flat) {
      setSettled(false)
      return
    }
    const timer = setTimeout(() => setSettled(true), 700)
    return () => clearTimeout(timer)
  }, [flat])
  useLayoutEffect(() => wakeFrames(1500), [settled])
  return settled && flat
}

function Contents({ look, isOpen, drive, tier, flat }: { look: GateLook; isOpen: boolean; drive?: Drive; tier: Tier; flat: boolean }) {
  const m = useHouseMaterials(usePbrTextures())
  const drawing = useSettledFlat(flat)
  const l = useMemo(() => gateLayout(look), [look.kind, look.widthM])
  if (isShutterKind(look.kind)) {
    return (
      <>
        <Shutter key={`s-${look.kind}`} look={look} isOpen={isOpen} drive={drive} />
        <ShutterSurroundings key={`w-${look.kind}`} look={look} m={m} tier={tier} flat={drawing} section={SECTION} />
        {drawing && <Elevation look={look} />}
      </>
    )
  }
  return (
    <>
      <group scale={[look.kind === 'sliding' && look.slidesLeft ? -1 : 1, 1, 1]}>
        <Street kind={look.kind} openingW={look.widthM} keepClear={l.runBack} depth={l.depth} postW={l.post} m={m} tier={tier} section={SECTION} />
      </group>
      <GateLayoutView look={look} m={m} drawing={drawing}>
        <Mechanism look={look} isOpen={isOpen} drive={drive} />
      </GateLayoutView>
      <group visible={!drawing}>
        <FarSide m={m} edge={l.edge} />
      </group>
      {drawing && <Elevation look={look} />}
    </>
  )
}

function gateViews(look: GateLook): Record<ViewName, CameraView> {
  const shutter = isShutterKind(look.kind)
  const span = shutter
    ? Math.max(look.widthM + 1.6, look.heightM + 2.2)
    : look.kind === 'fence'
      ? look.widthM * 0.75 + 1
      : look.widthM * (look.kind === 'sliding' ? 1.6 : 1.25) + 1.2
  const radius = THREE.MathUtils.clamp(shutter ? span + 1.6 : span * 1.15 + 2.6, 4.4, 28)
  const targetY = shutter ? (look.kind === 'shop' ? 0 : 0.9) + look.heightM / 2 : Math.min(1.1, look.heightM * 0.5)
  const targetX = look.kind === 'sliding' ? look.widthM * 0.3 : 0
  const at = (theta: number, phi: number, r = radius): CameraView => {
    const p = new THREE.Vector3().setFromSphericalCoords(r, phi, theta)
    return { position: [targetX + p.x, targetY + p.y, p.z], target: [targetX, targetY, 0] }
  }
  return {
    angle: at(0.5, 1.28),
    front: at(0, 1.45, radius * 0.92),
    side: at(-0.85, 1.3),
    // The other side: from the street (or, for a shutter, from inside the room is not drawn).
    inside: shutter ? at(0.95, 1.2, radius * 1.1) : at(Math.PI - 0.35, 1.32),
  }
}

export function GateScene({
  look,
  isOpen,
  drive,
  bus,
  tier = 'medium',
  maxTier = 'medium',
  onTier = () => undefined,
  paused = false,
  onReady,
  rig,
  flat = false,
}: {
  look: GateLook
  isOpen: boolean
  drive?: Drive
  bus?: CameraBus
  tier?: Tier
  maxTier?: Tier
  onTier?: (tier: Tier) => void
  paused?: boolean
  onReady?: () => void
  /** A camera controller to use instead of the standard orbit rig (the designer's 2D/3D viewer). */
  rig?: ReactNode
  /** Seen as a flat 2D elevation: everything in focus, no depth of field. */
  flat?: boolean
}) {
  const fallbackBus = useMemo(() => new CameraBus(), [])
  const views = useMemo(() => gateViews(look), [look.kind, look.widthM, look.heightM])
  const shutter = isShutterKind(look.kind)
  return (
    <Stage
      fitAspect
      tier={tier}
      maxTier={maxTier}
      onTier={onTier}
      paused={paused}
      bus={bus ?? fallbackBus}
      views={views}
      initialView="angle"
      minDistance={3}
      maxDistance={30}
      shadowSpan={Math.max(12, look.widthM * 1.6)}
      onReady={onReady}
      rig={rig}
      flat={flat}
      focus={shutter ? [0, (look.kind === 'shop' ? 0 : 0.9) + look.heightM / 2, 0] : undefined}
    >
      <SceneMaterialsProvider>
        <Contents look={look} isOpen={isOpen} drive={drive} tier={tier} flat={flat} />
      </SceneMaterialsProvider>
    </Stage>
  )
}
