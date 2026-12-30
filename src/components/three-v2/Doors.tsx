'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { SceneTextures } from './assets'
import { reflect, type HouseMaterials } from './materials'
import { extrudeUV, placeAlong } from './geometry'
import { boxAt, channel, join, rodAt, softenEdges, useGeometry } from './mesh'
import { tiltLinkage, tiltPose, trolleyLead } from './linkage'
import { WALL_T } from './House'
import type { DoorLook } from './GarageScene'

/**
 * The three garage-door types, each with its own mechanism. Sizes come
 * straight from the configured opening (metres). Mechanism dimensions
 * are generic (a 380 mm track radius, a 13 mm curtain wrap), not any
 * manufacturer's specification.
 */

/** Door centre plane: just inside the garage, behind the brickwork. */
const DOOR_Z = -WALL_T - 0.035
const TRACK_R = 0.38
const OPEN_SECONDS = 4.2
/** The straight arm from the opener's trolley to a sectional door's top section. */
const OPENER_ARM = 0.62

/** Parts the X-ray view can pick out. */
export type DoorPart = 'springs' | 'opener' | 'tracks' | 'panels' | 'sensors'

/** Doorlink-orange highlight for a selected part (its glow can be pulsed). */
export const HIGHLIGHT = new THREE.MeshStandardMaterial({
  color: '#1769D2',
  emissive: '#1769D2',
  emissiveIntensity: 0.4,
  metalness: 0.55,
  roughness: 0.32,
})

/** Where a sectional door's mechanism sits, for labels and cameras. */
export function sectionalLayout(W: number, H: number) {
  const doorH = H + 0.04
  const verticalH = H + 0.02
  const horizontalL = doorH + 0.25
  return {
    doorZ: DOOR_Z,
    verticalH,
    trackR: TRACK_R,
    horizontalL,
    doorWidth: W + 0.1,
    shaftY: verticalH + TRACK_R + 0.12,
    shaftZ: -WALL_T - 0.1,
    railY: verticalH + TRACK_R + 0.09,
    railFront: -WALL_T - 0.22,
    // Long enough for the trolley to lead the open door by the length of its arm.
    railLength: horizontalL + 0.65,
    openTravel: verticalH + (Math.PI / 2) * TRACK_R + 0.06,
  }
}

export type Travel = { t: number; eased: number }

function thicknessFor(insulation?: string) {
  return insulation === 'insulated' ? 0.042 : insulation === 'backed' ? 0.032 : 0.022
}

/** Something that decides where the door is, such as the preview's remote (lib/motion). */
export type Drive = { readonly position: number }

/** 0 = closed, 1 = open; moves at a steady speed like a motor, with soft ends. */
function useTravel(isOpen: boolean, drive?: Drive) {
  const start = drive ? drive.position : isOpen ? 1 : 0
  const state = useRef({ t: start, eased: start })
  useFrame((_, delta) => {
    const s = state.current
    if (drive) {
      // The drive already ramps up and down, so its position is used as it is.
      s.t = s.eased = drive.position
      return
    }
    const step = Math.min(delta, 0.25) / OPEN_SECONDS
    const target = isOpen ? 1 : 0
    s.t += THREE.MathUtils.clamp(target - s.t, -step, step)
    s.eased = 0.5 - 0.5 * Math.cos(Math.PI * s.t)
  })
  return state
}

// ------------------------------------------------------------ materials

function finishSettings(look: DoorLook) {
  switch (look.finish) {
    case 'gloss':
      return { roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.06, normalScale: 0.08 }
    case 'matte':
      return { roughness: 0.78, clearcoat: 0, clearcoatRoughness: 0.5, normalScale: 0.35 }
    case 'woodgrain':
      return { roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.4, normalScale: 0.6 }
    default:
      return { roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.35, normalScale: 0.22 }
  }
}

/** Paint takes its colour from the sun more than from its surroundings, so the chosen colour is what shows. */
const PAINT_REFLECTION = 0.75

/** Painted steel (or timber-look) door skin, updated in place as options change. */
function useDoorMaterial(look: DoorLook, t: SceneTextures) {
  const material = useMemo(() => reflect(new THREE.MeshPhysicalMaterial(), PAINT_REFLECTION), [])
  useEffect(() => {
    const f = finishSettings(look)
    const wood = look.finish === 'woodgrain'
    material.color.set(look.color)
    material.roughness = f.roughness
    material.metalness = wood ? 0 : Math.min(0.12, look.metalness * 0.4)
    material.clearcoat = f.clearcoat
    material.clearcoatRoughness = f.clearcoatRoughness
    const map = wood ? t.woodColor : null
    const normal = wood ? t.woodNormal : t.steelNormal
    if (material.map !== map || material.normalMap !== normal) {
      material.map = map
      material.normalMap = normal
      material.needsUpdate = true
    }
    material.normalScale.set(f.normalScale, f.normalScale)
  }, [material, look.color, look.finish, look.metalness, t])
  useEffect(() => () => material.dispose(), [material])
  return material
}

function useHardwareMaterial(color: string) {
  const material = useMemo(() => reflect(new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.75 }), 0.8), [])
  useEffect(() => {
    material.color.set(color)
  }, [material, color])
  useEffect(() => () => material.dispose(), [material])
  return material
}

// Small parts whose look never changes, shared by every door.
const openerWhite = reflect(new THREE.MeshStandardMaterial({ color: '#e9e9e6', roughness: 0.5 }), 0.4)
const trolleyGrey = reflect(new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 0.5, metalness: 0.4 }), 0.4)
const chainMaterial = reflect(new THREE.MeshStandardMaterial({ color: '#4a4d50', metalness: 0.7, roughness: 0.5 }), 0.4)
const beltMaterial = new THREE.MeshStandardMaterial({ color: '#151617', roughness: 0.6 })
const lightLens = new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff3d6', emissiveIntensity: 1.4 })
const statusLight = new THREE.MeshStandardMaterial({ color: '#77ff9a', emissive: '#33ff77', emissiveIntensity: 1.5 })
const keyhole = new THREE.MeshStandardMaterial({ color: '#1a1a1a', metalness: 0.4, roughness: 0.5 })

// ------------------------------------------------------------ geometry

/**
 * A door section's cross-section, extruded across the door's width: a
 * chamfered joint top and bottom (the V line between sections) and, for
 * the ribbed style, pressed grooves.
 */
function sectionGeometry(width: number, height: number, thickness: number, profile: string) {
  const c = 0.009
  const front = thickness / 2
  const s = new THREE.Shape()
  s.moveTo(-front, -height / 2)
  s.lineTo(front - c, -height / 2)
  s.lineTo(front, -height / 2 + c)
  if (profile === 'ribbed') {
    const ribs = Math.max(2, Math.round(height / 0.125))
    const gw = 0.007
    const gd = 0.0045
    for (let i = 1; i < ribs; i++) {
      const y = -height / 2 + (height * i) / ribs
      s.lineTo(front, y - gw)
      s.lineTo(front - gd, y - gw / 3)
      s.lineTo(front - gd, y + gw / 3)
      s.lineTo(front, y + gw)
    }
  }
  s.lineTo(front, height / 2 - c)
  s.lineTo(front - c, height / 2)
  s.lineTo(-front, height / 2)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, UVGenerator: extrudeUV, curveSegments: 1 })
  // Shape x is depth (→ world z), extrusion is width (→ world x).
  g.rotateY(-Math.PI / 2)
  g.translate(width / 2, 0, 0)
  return g
}

/** How the raised fields share out a section's width. */
function fieldLayout(width: number, span?: [number, number]) {
  // `span` keeps the fields clear of a side window stack.
  const x0 = span ? span[0] : -width / 2
  const usable = span ? span[1] - span[0] : width
  const across = Math.max(2, Math.round(usable / 0.62))
  const gap = 0.09
  const margin = 0.14
  const fw = (usable - margin * 2 - gap * (across - 1)) / across
  return { fw, centres: Array.from({ length: across }, (_, i) => x0 + margin + fw / 2 + i * (fw + gap)) }
}

/** Raised (embossed) fields on a section, as one merged mesh. */
function raisedFieldsGeometry(width: number, height: number, rows: number, span?: [number, number]) {
  const { fw, centres } = fieldLayout(width, span)
  const bevel = 0.022
  const fh = (height - 0.1 * (rows + 1)) / rows
  const w = fw - bevel * 2
  const h = fh - bevel * 2
  const s = new THREE.Shape()
  s.moveTo(-w / 2, -h / 2)
  s.lineTo(w / 2, -h / 2)
  s.lineTo(w / 2, h / 2)
  s.lineTo(-w / 2, h / 2)
  s.closePath()
  const parts: THREE.BufferGeometry[] = []
  for (let r = 0; r < rows; r++) {
    for (const x of centres) {
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.002,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: bevel,
        bevelSegments: 1,
        UVGenerator: extrudeUV,
      })
      parts.push(g.translate(x, -height / 2 + 0.1 + fh / 2 + r * (fh + 0.1), 0))
    }
  }
  return join(parts)
}

/** One framed window on a section, centred on (x, 0). */
interface Lite {
  x: number
  gw: number
  gh: number
}

/** Width of the frame moulding around a window, bevel included. */
const LITE_FRAME = 0.036

/** The row of windows across the top of a door. */
function windowRow(width: number, sectionH: number, style: string, profile: string): Lite[] {
  const wide = style === 'top-row-wide'
  const gh = sectionH * (wide ? 0.62 : 0.5)
  if (profile === 'carriage') {
    // Laid out leaf by leaf between the stiles: a pair in each, or one wide one.
    const leaves = carriageBays(width) * 2
    const leafW = width / leaves
    const inner = leafW - CARRIAGE_TRIM * 2
    const fits = Math.min(gh, sectionH - CARRIAGE_TRIM * 2 - LITE_FRAME * 2 - 0.02)
    return Array.from({ length: leaves }, (_, k) => -width / 2 + leafW * (k + 0.5)).flatMap((cx) =>
      wide ? [{ x: cx, gw: inner - 0.12, gh: fits }] : [-1, 1].map((s) => ({ x: cx + (s * inner) / 4, gw: inner / 2 - 0.1, gh: fits }))
    )
  }
  if (profile === 'raised' && !wide) {
    // Each window takes the place of one raised field, in line with those below.
    const { fw, centres } = fieldLayout(width)
    return centres.map((x) => ({ x, gw: fw - LITE_FRAME * 2, gh }))
  }
  const count = wide ? Math.max(4, Math.round(width / 0.48)) : width > 3.7 ? 8 : 4
  const margin = wide ? 0.12 : 0.22
  const slot = (width - margin * 2) / count
  const gw = wide ? slot - 0.05 - LITE_FRAME : Math.min(0.56, slot * 0.62)
  return Array.from({ length: count }, (_, i) => ({ x: -width / 2 + margin + slot * (i + 0.5), gw, gh }))
}

/** Glazed inserts: frames as one mesh, glass as another. */
function liteGeometries(lites: Lite[]) {
  const frames: THREE.BufferGeometry[] = []
  const glass: THREE.BufferGeometry[] = []
  const f = 0.03
  for (const { x, gw, gh } of lites) {
    const outer = new THREE.Shape()
    outer.moveTo(x - gw / 2 - f, -gh / 2 - f)
    outer.lineTo(x + gw / 2 + f, -gh / 2 - f)
    outer.lineTo(x + gw / 2 + f, gh / 2 + f)
    outer.lineTo(x - gw / 2 - f, gh / 2 + f)
    outer.closePath()
    const hole = new THREE.Path()
    hole.moveTo(x - gw / 2, -gh / 2)
    hole.lineTo(x - gw / 2, gh / 2)
    hole.lineTo(x + gw / 2, gh / 2)
    hole.lineTo(x + gw / 2, -gh / 2)
    hole.closePath()
    outer.holes.push(hole)
    frames.push(
      new THREE.ExtrudeGeometry(outer, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, UVGenerator: extrudeUV })
    )
    // Just proud of the solid skin and well behind the frame's face, so it reads as set in.
    glass.push(new THREE.PlaneGeometry(gw, gh).translate(x, 0, 0.003))
  }
  return { frames: softenEdges(join(frames)), glass: join(glass) }
}

/**
 * The sheen on a pane: a little sky at the top, and the soft slanted glint
 * of glass. It keeps its look from every angle, even square on (the 2D
 * view), where there is only lawn to reflect.
 */
const paneSheen = (() => {
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1)
      const v = y / (size - 1)
      const across = u - (v - 0.5) * 0.25
      const glint =
        THREE.MathUtils.smoothstep(across, 0.16, 0.26) * (1 - THREE.MathUtils.smoothstep(across, 0.4, 0.52)) +
        0.6 * THREE.MathUtils.smoothstep(across, 0.54, 0.6) * (1 - THREE.MathUtils.smoothstep(across, 0.62, 0.7))
      const level = 0.3 + 0.42 * v + 0.24 * glint
      data.set([255 * level * 0.84, 255 * level * 0.93, 255 * level, 255], (y * size + x) * 4)
    }
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
})()

const glassMaterial = reflect(
  new THREE.MeshPhysicalMaterial({
    color: '#0b1218',
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    emissive: '#ffffff',
    emissiveMap: paneSheen,
    emissiveIntensity: 0.16,
  }),
  0.5
)

/** Obscure glazing for a full-view door: light gets through, the garage's contents don't show. */
const frostedGlassMaterial = reflect(
  new THREE.MeshPhysicalMaterial({
    color: '#838b91',
    roughness: 0.4,
    clearcoat: 0.6,
    clearcoatRoughness: 0.15,
    emissive: '#ffffff',
    emissiveMap: paneSheen,
    emissiveIntensity: 0.14,
    side: THREE.DoubleSide,
  }),
  0.9
)

/** The shadow line between boards on a carriage door. */
const grooveMaterial = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.32, depthWrite: false })

/** Where a side stack's lite sits on a section, and how big it is. */
export function stackLite(width: number, sectionH: number, side: 1 | -1) {
  const gw = THREE.MathUtils.clamp(width * 0.2, 0.62, 1.0)
  const gh = Math.min(0.3, sectionH * 0.46)
  const x = side * (width / 2 - 0.3 - gw / 2)
  return { x, gw, gh }
}

/** Width of a carriage door's stiles and rails. */
const CARRIAGE_TRIM = 0.1

/** How many bays (pairs of leaves) a carriage door is drawn with. */
function carriageBays(width: number) {
  return width > 3.4 ? 2 : 1
}

/**
 * Carriage-door trim for one section: stiles at every leaf edge, a rail
 * along the bottom of the door, the top, and under the window row, and the
 * shadow lines between vertical boards.
 */
function carriageGeometries(width: number, height: number, index: number, count: number, avoid: [number, number] | null, boards: boolean) {
  const leaves = carriageBays(width) * 2
  const leafW = width / leaves
  const tb = CARRIAGE_TRIM
  const proud = 0.012
  const trim: THREE.BufferGeometry[] = []
  const grooves: THREE.BufferGeometry[] = []
  const box = (w: number, h: number, x: number, y: number) => boxAt(w, h, proud, x, y, proud / 2)
  for (let k = 0; k < leaves; k++) {
    const x0 = -width / 2 + k * leafW
    trim.push(box(tb, height, x0 + tb / 2, 0), box(tb, height, x0 + leafW - tb / 2, 0))
    const inner = leafW - tb * 2
    const cx = x0 + leafW / 2
    if (index === 0) trim.push(box(inner, tb, cx, -height / 2 + tb / 2))
    if (index === count - 1) trim.push(box(inner, tb, cx, height / 2 - tb / 2), box(inner, tb, cx, -height / 2 + tb / 2))
    if (boards) {
      const n = Math.max(2, Math.round(inner / 0.13))
      for (let j = 1; j < n; j++) {
        const x = x0 + tb + (inner * j) / n
        if (avoid && x > avoid[0] && x < avoid[1]) continue
        const g = new THREE.BoxGeometry(0.006, height, 0.001)
        g.translate(x, 0, 0.0012)
        grooves.push(g)
      }
    }
  }
  return { trim: softenEdges(join(trim)), grooves: grooves.length ? join(grooves) : null }
}

/** A full-view section: an aluminium frame with one pane behind it. */
function fullViewGeometries(width: number, height: number, thickness: number) {
  const rail = 0.045
  const stile = 0.05
  const lites = Math.max(2, Math.round(width / 1.2))
  const parts: THREE.BufferGeometry[] = []
  const box = (w: number, h: number, x: number, y: number) => boxAt(w, h, thickness, x, y)
  parts.push(box(width, rail, 0, height / 2 - rail / 2), box(width, rail, 0, -height / 2 + rail / 2))
  for (let i = 0; i <= lites; i++) {
    const x = -width / 2 + stile / 2 + ((width - stile) * i) / lites
    parts.push(box(stile, height - rail * 2, x, 0))
  }
  const frame = softenEdges(join(parts))
  const glass = new THREE.PlaneGeometry(width - stile, height - rail * 2)
  return { frame, glass }
}

function SectionFace({
  width,
  height,
  thickness,
  look,
  material,
  windows,
  rows = 1,
  index = 0,
  count = 1,
}: {
  width: number
  height: number
  thickness: number
  look: DoorLook
  material: THREE.Material
  /** This section carries the top row of windows, when the door has one. */
  windows: boolean
  rows?: number
  /** Which section this is, from the floor, and how many there are. */
  index?: number
  count?: number
}) {
  const fullView = look.profile === 'full-view'
  const carriage = look.profile === 'carriage'
  const stackSide: 1 | -1 | 0 = fullView ? 0 : look.windows === 'right-stack' ? 1 : look.windows === 'left-stack' ? -1 : 0
  const topRow = windows && !fullView && (look.windows === 'top-row' || look.windows === 'top-row-wide')
  const faceH = Math.min(height, 0.62)
  const lites = useMemo<Lite[]>(
    () => (topRow ? windowRow(width, faceH, look.windows, look.profile) : stackSide ? [stackLite(width, height, stackSide)] : []),
    [topRow, stackSide, width, height, faceH, look.windows, look.profile]
  )
  const glazingY = topRow && rows > 1 ? height / 2 - faceH / 2 - 0.08 : 0

  // Everything painted in the door colour is one mesh: skin, raised fields,
  // carriage trim and window frames. Glass and board shadows are the others.
  const { skin, glass, grooves } = useMemo(() => {
    const face = thickness / 2
    if (fullView) {
      const { frame, glass } = fullViewGeometries(width, height, thickness)
      return { skin: frame, glass, grooves: null }
    }
    const parts: THREE.BufferGeometry[] = [sectionGeometry(width, height, thickness, carriage ? 'flush' : look.profile)]
    if (look.profile === 'raised') {
      if (stackSide) {
        const edge = lites[0].x - stackSide * (lites[0].gw / 2 + 0.16)
        parts.push(raisedFieldsGeometry(width, height, rows, stackSide > 0 ? [-width / 2, edge] : [edge, width / 2]).translate(0, 0, face - 0.004))
      } else if (!topRow) parts.push(raisedFieldsGeometry(width, height, rows).translate(0, 0, face - 0.004))
      // On a one-piece door the fields carry on below the window row.
      else if (rows > 1) parts.push(raisedFieldsGeometry(width, height - 0.8, rows - 1).translate(0, -0.4, face - 0.004))
    }
    let grooves: THREE.BufferGeometry | null = null
    if (carriage) {
      const avoid: [number, number] | null = stackSide ? [lites[0].x - lites[0].gw / 2 - 0.06, lites[0].x + lites[0].gw / 2 + 0.06] : null
      const made = carriageGeometries(width, height, index, count, avoid, !topRow)
      parts.push(made.trim.translate(0, 0, face))
      grooves = made.grooves?.translate(0, 0, face) ?? null
    }
    let glass: THREE.BufferGeometry | null = null
    if (lites.length) {
      const made = liteGeometries(lites)
      parts.push(made.frames.translate(0, glazingY, face))
      glass = made.glass.translate(0, glazingY, face)
    }
    const skin = join(parts)
    if (carriage) {
      // Timber grain runs up the boards.
      const uv = skin.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
    }
    return { skin, glass, grooves }
  }, [fullView, carriage, width, height, thickness, look.profile, stackSide, topRow, rows, index, count, lites, glazingY])
  useEffect(
    () => () => {
      skin.dispose()
      glass?.dispose()
      grooves?.dispose()
    },
    [skin, glass, grooves]
  )
  return (
    <group>
      <mesh geometry={skin} material={material} castShadow receiveShadow />
      {glass && <mesh geometry={glass} material={fullView ? frostedGlassMaterial : glassMaterial} castShadow={fullView} />}
      {grooves && <mesh geometry={grooves} material={grooveMaterial} />}
    </group>
  )
}

/** The coach-house set as one mesh: a pair of pulls where leaves meet, strap hinges on their outer edges. */
function coachGeometry(width: number, pulls: { y: number; length: number } | null, hinges: number[]) {
  const bays = carriageBays(width)
  const bayW = width / bays
  const parts: THREE.BufferGeometry[] = []
  for (let b = 0; b < bays; b++) {
    const cx = -width / 2 + bayW * (b + 0.5)
    for (const side of [-1, 1]) {
      if (pulls) {
        const x = cx + side * 0.085
        parts.push(boxAt(0.022, pulls.length, 0.02, x, pulls.y, 0.034))
        for (const end of [-1, 1]) parts.push(boxAt(0.04, 0.05, 0.016, x, pulls.y + end * pulls.length * 0.4, 0.02))
      }
      for (const y of hinges) {
        const x = cx + side * (bayW / 2 - 0.03)
        parts.push(boxAt(0.34, 0.04, 0.008, x - side * 0.17, y, 0.014), boxAt(0.05, 0.05, 0.008, x - side * 0.36, y, 0.014, Math.PI / 4))
      }
    }
  }
  return parts.length ? join(parts) : null
}

/**
 * What sits on the face of one section: the centre lock handle, or the
 * coach-house set (pulls at hand height, strap hinges on the top and bottom
 * sections), or nothing.
 */
function SectionHardware({ look, width, height, index, count, material }: { look: DoorLook; width: number; height: number; index: number; count: number; material: THREE.Material }) {
  const style = look.profile === 'full-view' ? 'none' : (look.handles ?? 'lock')
  const topRow = index === count - 1 && look.windows.startsWith('top-row')
  const stack = look.windows.endsWith('-stack')
  const coach = useGeometry(() => {
    if (style !== 'decorative') return null
    // The section whose middle is nearest a comfortable hand height.
    const handleIndex = Math.min(count - 1, Math.max(0, Math.round(1.0 / height - 0.5)))
    const pulls = index === handleIndex ? { y: 0, length: Math.min(0.3, height * 0.6) } : null
    // A strap never crosses a window: on a glazed section it sits on the rail below.
    const gh = topRow ? windowRow(width, Math.min(height, 0.62), look.windows, look.profile)[0].gh : stack ? stackLite(width, height, 1).gh : 0
    const y = gh ? -height / 2 + Math.max(0.03, (height / 2 - gh / 2 - LITE_FRAME) / 2) : 0
    return coachGeometry(width, pulls, index === 0 || index === count - 1 ? [y] : [])
  }, [style, width, height, index, count, topRow, stack, look.windows, look.profile])
  if (style === 'lock') return index === Math.min(1, count - 1) ? <LockHandle material={material} /> : null
  return coach && <mesh geometry={coach} material={material} castShadow />
}

const lockGeometry = join([boxAt(0.07, 0.16, 0.008), boxAt(0.15, 0.028, 0.02, 0, 0, 0.022)])
const keyholeGeometry = new THREE.CylinderGeometry(0.011, 0.011, 0.006, 16).rotateX(Math.PI / 2).translate(0, 0.05, 0.006)

function LockHandle({ material }: { material: THREE.Material }) {
  return (
    <group>
      <mesh material={material} geometry={lockGeometry} castShadow />
      <mesh material={keyhole} geometry={keyholeGeometry} />
    </group>
  )
}

// ---------------------------------------------------- sectional tracks

/** A point on a sectional door's track, `s` metres along it from the floor. */
function trackPoint(s: number, verticalH: number, out: THREE.Vector2) {
  if (s <= verticalH) return out.set(s, DOOR_Z)
  const arc = (Math.PI / 2) * TRACK_R
  if (s <= verticalH + arc) {
    const a = (s - verticalH) / TRACK_R
    return out.set(verticalH + TRACK_R * Math.sin(a), DOOR_Z - TRACK_R * (1 - Math.cos(a)))
  }
  return out.set(verticalH + TRACK_R, DOOR_Z - TRACK_R - (s - verticalH - arc))
}

/** A sectional door's track on both sides: a pressed channel up the jamb, round the bend and back along the ceiling. */
function trackGeometry(x: number, verticalH: number, horizontalL: number) {
  const path = [new THREE.Vector2(0, DOOR_Z)]
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2)
    path.push(new THREE.Vector2(verticalH + TRACK_R * Math.sin(a), DOOR_Z - TRACK_R * (1 - Math.cos(a))))
  }
  path.push(new THREE.Vector2(verticalH + TRACK_R, DOOR_Z - TRACK_R - horizontalL))
  return join([channel(path, x, 1), channel(path, -x, -1)])
}

/** A coil spring along x, `length` long, centred on the origin. */
function helixGeometry(length: number, radius: number, wire: number, turns: number, stepsPerTurn = 10) {
  const pts: THREE.Vector3[] = []
  const steps = turns * stepsPerTurn
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * turns * Math.PI * 2
    pts.push(new THREE.Vector3((i / steps) * length - length / 2, Math.sin(a) * radius, Math.cos(a) * radius))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, wire, 4, false)
}

// --------------------------------------------------------------- opener

function Opener({
  kind,
  y,
  frontZ,
  length,
  trolleyZ,
  m,
  glow = false,
}: {
  kind: string
  y: number
  frontZ: number
  length: number
  trolleyZ: React.MutableRefObject<number>
  m: HouseMaterials
  glow?: boolean
}) {
  const trolley = useRef<THREE.Group>(null)
  useFrame(() => {
    if (trolley.current) trolley.current.position.z = trolleyZ.current
  })
  const direct = kind === 'direct'
  const rail = useGeometry(() => boxAt(0.045, 0.035, length, 0, 0, frontZ - length / 2), [length, frontZ])
  const belt = useGeometry(() => boxAt(0.02, kind === 'chain' ? 0.008 : 0.004, length - 0.1, 0, -0.022, frontZ - length / 2), [kind, length, frontZ])
  if (kind === 'none') return null
  const backZ = frontZ - length
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={rail} material={m.steel} castShadow />
      {!direct && <mesh geometry={belt} material={kind === 'chain' ? chainMaterial : beltMaterial} />}
      {/* Header bracket */}
      <mesh position={[0, 0.02, frontZ + 0.03]} material={m.darkSteel}>
        <boxGeometry args={[0.12, 0.06, 0.04]} />
      </mesh>
      {/* Motor head (fixed at the back unless direct drive) */}
      {!direct && (
        <group position={[0, -0.06, backZ - 0.2]}>
          <mesh castShadow material={glow ? HIGHLIGHT : openerWhite}>
            <boxGeometry args={[0.34, 0.18, 0.44]} />
          </mesh>
          <mesh position={[0, -0.091, 0.05]} material={lightLens}>
            <boxGeometry args={[0.22, 0.004, 0.2]} />
          </mesh>
        </group>
      )}
      {/* Trolley, or the travelling motor on a direct-drive opener */}
      <group ref={trolley}>
        <mesh position={[0, direct ? -0.08 : -0.035, 0]} castShadow material={glow ? HIGHLIGHT : direct ? openerWhite : trolleyGrey}>
          <boxGeometry args={direct ? [0.26, 0.16, 0.32] : [0.07, 0.05, 0.12]} />
        </mesh>
      </group>
    </group>
  )
}

/** A straight bar one metre long along y, stretched once to an arm's length by placeAlong. */
const armGeometry = new THREE.BoxGeometry(0.03, 1, 0.012)

// ------------------------------------------------------------ sectional

export function SectionalDoor({
  look,
  W,
  H,
  isOpen,
  drive,
  t,
  m,
  travelRef,
  highlight = null,
  panelMaterial = null,
}: {
  look: DoorLook
  W: number
  H: number
  isOpen: boolean
  drive?: Drive
  t: SceneTextures
  m: HouseMaterials
  /** Drive the door from outside (the X-ray demos) instead of isOpen. */
  travelRef?: React.MutableRefObject<Travel>
  highlight?: DoorPart | null
  panelMaterial?: THREE.Material | null
}) {
  const doorMaterial = useDoorMaterial(look, t)
  const material = panelMaterial ?? doorMaterial
  const hardware = useHardwareMaterial(look.hardwareColor)
  const ownTravel = useTravel(isOpen, drive)
  const travel = travelRef ?? ownTravel
  const hl = (part: DoorPart, base: THREE.Material) => (highlight === part ? HIGHLIGHT : base)
  const springs = useRef<Array<THREE.Mesh | null>>([])
  const thickness = thicknessFor(look.insulation)
  const n = Math.max(3, Math.min(6, look.panelCount || 4))
  const L = useMemo(() => sectionalLayout(W, H), [W, H])
  const { verticalH, horizontalL, openTravel, shaftY, shaftZ, railY, railFront, railLength, doorWidth: DW } = L
  const doorH = H + 0.04
  const ph = doorH / n
  const kind = look.opener ?? 'belt'
  const panels = useRef<Array<THREE.Group | null>>([])
  const drums = useRef<Array<THREE.Mesh | null>>([])
  const cables = useRef<Array<THREE.Mesh | null>>([])
  const hinges = useRef<THREE.InstancedMesh>(null)
  const stems = useRef<THREE.InstancedMesh>(null)
  const tyres = useRef<THREE.InstancedMesh>(null)
  const arm = useRef<THREE.Mesh>(null)
  const trolleyZ = useRef(DOOR_Z - 0.2)

  const springGeometry = useGeometry(() => helixGeometry(0.62, 0.045, 0.0055, 46), [])
  const track = useGeometry(() => trackGeometry(DW / 2 + 0.035, verticalH, horizontalL), [DW, verticalH, horizontalL])
  const trackFixings = useGeometry(() => {
    const parts: THREE.BufferGeometry[] = []
    const x = DW / 2 + 0.035
    for (const side of [-1, 1]) {
      // Angle brackets back to the jamb, a plate at the bend, and hangers from the ceiling.
      for (const k of [0.12, 0.5, 0.88]) parts.push(boxAt(0.05, 0.06, 0.05, side * (x + 0.045), verticalH * k, -WALL_T - 0.026))
      parts.push(boxAt(0.004, 0.2, 0.14, side * (x + 0.026), verticalH + 0.06, -WALL_T - 0.072))
      for (const k of [0.35, 0.95]) parts.push(boxAt(0.03, 0.17, 0.004, side * (x + 0.012), verticalH + TRACK_R + 0.1, DOOR_Z - TRACK_R - horizontalL * k))
    }
    return join(parts)
  }, [DW, verticalH, horizontalL])
  const shaftPlates = useGeometry(
    () => join([boxAt(0.1, 0.16, 0.012, 0, 0, 0.03), ...[-1, 1].map((side) => boxAt(0.012, 0.16, 0.1, side * (DW / 2 + 0.062), 0, 0.05))]),
    [DW]
  )
  // Hinge leaves at the top and bottom of each section's inside face, meeting at the joints.
  const hingeGeometry = useGeometry(
    () =>
      join(
        [-DW / 2 + 0.06, -DW / 4, 0, DW / 4, DW / 2 - 0.06].flatMap((x) => [-1, 1].map((end) => boxAt(0.06, 0.055, 0.008, x, end * (ph / 2 - 0.028), -thickness / 2 - 0.004)))
      ),
    [DW, ph, thickness]
  )

  // Anything here that changes where parts sit moves them on the next frame, door still or not.
  const placed = useMemo(() => ({ at: NaN }), [L, n, kind]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => {
    const s0 = travel.current.eased * openTravel
    if (placed.at === s0) return
    placed.at = s0
    // Lying under the ceiling, the door has lost most of the sky it reflected.
    reflect(doorMaterial, PAINT_REFLECTION * THREE.MathUtils.lerp(1, 0.45, travel.current.eased))
    const a = new THREE.Vector2()
    const b = new THREE.Vector2()
    for (let i = 0; i < n; i++) {
      const g = panels.current[i]
      if (!g) continue
      trackPoint(s0 + i * ph, verticalH, a)
      trackPoint(s0 + (i + 1) * ph, verticalH, b)
      g.position.set(0, (a.x + b.x) / 2, (a.y + b.y) / 2)
      g.rotation.x = Math.atan2(b.y - a.y, b.x - a.x)
      g.updateMatrix()
      hinges.current?.setMatrixAt(i, g.matrix)
      if (i === n - 1 && arm.current) {
        // The opener's arm is one rigid bar from the top section to the trolley.
        const top = new THREE.Vector3(0, ph / 2 - 0.12, -thickness / 2 - 0.02).applyMatrix4(g.matrix)
        const y = railY - 0.06
        trolleyZ.current = top.z - trolleyLead(OPENER_ARM, y - top.y)
        placeAlong(arm.current, new THREE.Vector3(0, y, trolleyZ.current), top)
      }
    }
    // Rollers run in the track at each joint, and on brackets at the door's foot and head.
    const m4 = new THREE.Matrix4()
    for (let i = 0; i <= n; i++) {
      trackPoint(s0 + THREE.MathUtils.clamp(i * ph, 0.06, doorH - 0.06), verticalH, a)
      for (const side of [0, 1]) {
        const x = (side ? 1 : -1) * (DW / 2 + 0.005)
        stems.current?.setMatrixAt(i * 2 + side, m4.makeTranslation(x, a.x, a.y))
        tyres.current?.setMatrixAt(i * 2 + side, m4.makeTranslation(x + (side ? 0.03 : -0.03), a.x, a.y))
      }
    }
    for (const parts of [hinges, stems, tyres]) if (parts.current) parts.current.instanceMatrix.needsUpdate = true
    // Cable drums turn as the cable winds on.
    for (const d of drums.current) if (d) d.rotation.x = -s0 / 0.055
    // The springs wind up as the door closes and give that energy back as it opens.
    springs.current.forEach((sp, i) => {
      if (sp) sp.rotation.x = (i === 0 ? 1 : -1) * (openTravel - s0) * 0.9
    })
    // Lift cables from the drums down to the bottom brackets.
    trackPoint(s0, verticalH, a)
    cables.current.forEach((c, i) => {
      if (!c) return
      const x = (i === 0 ? -1 : 1) * (DW / 2 + 0.005)
      placeAlong(c, new THREE.Vector3(x, a.x + 0.04, a.y - 0.015), new THREE.Vector3(x, shaftY - 0.05, shaftZ + 0.03))
    })
  })

  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <group key={`${n}-${i}`} ref={(el) => void (panels.current[i] = el)}>
          <SectionFace width={DW} height={ph} thickness={thickness} look={look} material={material} windows={i === n - 1} index={i} count={n} />
          <group position={[0, 0, thickness / 2]}>
            <SectionHardware look={look} width={DW} height={ph} index={i} count={n} material={hardware} />
          </group>
          {/* Bottom seal */}
          {i === 0 && (
            <mesh position={[0, -ph / 2 + 0.008, 0]} material={m.rubber}>
              <boxGeometry args={[DW, 0.016, thickness + 0.004]} />
            </mesh>
          )}
        </group>
      ))}
      {/* Hinges and rollers for the whole door, moved with their sections */}
      <group key={n}>
        <instancedMesh ref={hinges} args={[undefined, undefined, n]} geometry={hingeGeometry} material={m.steel} frustumCulled={false} />
        <instancedMesh ref={stems} args={[undefined, undefined, (n + 1) * 2]} geometry={stemGeometry} material={hl('tracks', m.steel)} frustumCulled={false} />
        <instancedMesh ref={tyres} args={[undefined, undefined, (n + 1) * 2]} geometry={tyreGeometry} material={hl('tracks', m.rubber)} frustumCulled={false} />
      </group>
      <mesh geometry={track} material={hl('tracks', m.steel)} castShadow />
      <mesh geometry={trackFixings} material={hl('tracks', m.darkSteel)} />

      {/* Torsion spring assembly above the opening */}
      <group position={[0, shaftY, shaftZ]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={hl('springs', m.steel)} castShadow>
          <cylinderGeometry args={[0.013, 0.013, DW + 0.14, 10]} />
        </mesh>
        <mesh ref={(el) => void (springs.current[0] = el)} geometry={springGeometry} position={[-0.36, 0, 0]} material={hl('springs', m.darkSteel)} />
        <mesh ref={(el) => void (springs.current[1] = el)} geometry={springGeometry} position={[0.36, 0, 0]} material={hl('springs', m.darkSteel)} />
        <mesh geometry={shaftPlates} material={hl('springs', m.darkSteel)} />
        {[-1, 1].map((side, i) => (
          <mesh key={side} ref={(el) => void (drums.current[i] = el)} position={[side * (DW / 2 + 0.005), 0, 0]} geometry={drumGeometry} material={hl('springs', m.steel)} />
        ))}
      </group>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(el) => void (cables.current[i] = el)} material={hl('springs', m.darkSteel)}>
          <cylinderGeometry args={[0.0025, 0.0025, 1, 4]} />
        </mesh>
      ))}

      <Opener
        kind={kind}
        y={railY}
        frontZ={railFront}
        length={railLength}
        trolleyZ={trolleyZ}
        m={highlight === 'opener' ? { ...m, steel: HIGHLIGHT, darkSteel: HIGHLIGHT } : m}
        glow={highlight === 'opener'}
      />
      {kind !== 'none' && <mesh ref={arm} geometry={armGeometry} material={highlight === 'opener' ? HIGHLIGHT : m.darkSteel} castShadow />}
    </group>
  )
}

const stemGeometry = rodAt(0.006, 0.06, 0, 0, 0, 6)
const tyreGeometry = rodAt(0.024, 0.016, 0, 0, 0, 12)
// Grooved for the cable, so its turning shows.
const drumGeometry = join([rodAt(0.05, 0.05, 0, 0, 0, 14), rodAt(0.058, 0.006, -0.022, 0, 0, 14), rodAt(0.058, 0.006, 0.022, 0, 0, 14)])

// --------------------------------------------------------------- roller

const PITCH = 0.076
const AMPLITUDE = 0.0065
const R0 = 0.13
const WRAP_K = 0.013 / (Math.PI * 2)
const CLOSED_WRAP = 1.25

/** Angle wound for a given length of curtain on the drum (Archimedean spiral). */
const thetaFor = (length: number) => (-R0 + Math.sqrt(R0 * R0 + 2 * WRAP_K * length)) / WRAP_K

/** The wheel the curtain winds onto: four spokes and a rim. */
const drumWheelGeometry = join([
  ...[0, 1, 2, 3].map((k) => boxAt(0.012, R0 * 2, 0.02).rotateX((k * Math.PI) / 4)),
  new THREE.TorusGeometry(R0, 0.01, 6, 20).rotateY(Math.PI / 2),
])

export function RollerDoor({
  look,
  W,
  H,
  isOpen,
  drive,
  t,
  m,
}: {
  look: DoorLook
  W: number
  H: number
  isOpen: boolean
  drive?: Drive
  t: SceneTextures
  m: HouseMaterials
}) {
  const material = useDoorMaterial(look, t)
  const hardware = useHardwareMaterial(look.hardwareColor)
  const travel = useTravel(isOpen, drive)
  const DW = W + 0.1
  const zGuide = DOOR_Z
  const yGuide = H + 0.06
  const yc = H + 0.33
  const zc = zGuide - 0.19
  const lift = H + 0.01
  const transitionClosed = Math.hypot(yc - yGuide, zc + R0 + WRAP_K * thetaFor(CLOSED_WRAP) - zGuide)
  const total = yGuide + transitionClosed + CLOSED_WRAP
  const rows = Math.ceil(total / 0.0095)
  const bottomRail = useRef<THREE.Group>(null)
  const lock = useRef<THREE.Group>(null)
  const discs = useRef<Array<THREE.Mesh | null>>([])
  const guides = useGeometry(
    () => {
      const x = DW / 2 + 0.01
      const at = yGuide / 2
      return join(
        [-1, 1].flatMap((side) => [
          boxAt(0.06, yGuide, 0.006, side * x, at, 0.035),
          boxAt(0.06, yGuide, 0.006, side * x, at, -0.035),
          boxAt(0.006, yGuide, 0.07, side * (x + 0.03), at, 0),
        ])
      )
    },
    [DW, yGuide]
  )
  // The curtain is seen from both sides as it coils.
  useEffect(() => {
    material.side = THREE.DoubleSide
    material.needsUpdate = true
  }, [material])

  const geometry = useGeometry(() => {
    const g = new THREE.BufferGeometry()
    const positions = new Float32Array(rows * 2 * 3)
    const uvs = new Float32Array(rows * 2 * 2)
    const index: number[] = []
    for (let i = 0; i < rows; i++) {
      const u = (i / (rows - 1)) * total
      uvs.set([0, u, DW, u], i * 4)
      if (i < rows - 1) {
        const a = i * 2
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    g.setIndex(index)
    return g
  }, [rows, total, DW])

  // The curtain is reshaped only while it moves (or when the door's size changes).
  const placed = useMemo(() => ({ at: NaN }), [geometry]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => {
    const p = travel.current.eased * lift
    if (placed.at === p) return
    placed.at = p
    const vertical = yGuide - p
    // Iterate once: the wrapped length sets the coil's outer radius,
    // which sets the transition length, which sets the wrapped length.
    let wrapped = total - vertical - transitionClosed
    let rOut = R0 + WRAP_K * thetaFor(wrapped)
    const transition = Math.hypot(yc - yGuide, zc + rOut - zGuide)
    wrapped = Math.max(0.01, total - vertical - transition)
    const thetaTotal = thetaFor(wrapped)
    rOut = R0 + WRAP_K * thetaTotal
    const departY = yc
    const departZ = zc + rOut
    const pos = geometry.attributes.position as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    for (let i = 0; i < rows; i++) {
      const u = (i / (rows - 1)) * total
      let y: number
      let z: number
      let ny: number
      let nz: number
      if (u <= vertical) {
        y = p + u
        z = zGuide
        ny = 0
        nz = 1
      } else if (u <= vertical + transition) {
        const k = (u - vertical) / transition
        y = yGuide + (departY - yGuide) * k
        z = zGuide + (departZ - zGuide) * k
        const ty = departY - yGuide
        const tz = departZ - zGuide
        const len = Math.hypot(ty, tz)
        ny = -tz / len
        nz = ty / len
      } else {
        // Inwards along the spiral from the departure point.
        const d = u - vertical - transition
        const disc = Math.max(0, rOut * rOut - 2 * WRAP_K * d)
        const theta = (rOut - Math.sqrt(disc)) / WRAP_K
        const r = rOut - WRAP_K * theta
        y = yc + r * Math.sin(theta)
        z = zc + r * Math.cos(theta)
        ny = Math.sin(theta)
        nz = Math.cos(theta)
      }
      const wave = AMPLITUDE * Math.sin((u / PITCH) * Math.PI * 2)
      y += ny * wave
      z += nz * wave
      arr.set([-DW / 2, y, z, DW / 2, y, z], i * 6)
    }
    pos.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    if (bottomRail.current) bottomRail.current.position.set(0, p, zGuide)
    // Above the guides the curtain leans back to the drum and takes the lock with it.
    if (lock.current) lock.current.visible = p + 0.32 < yGuide
    const spin = thetaTotal - thetaFor(CLOSED_WRAP)
    for (const d of discs.current) if (d) d.rotation.x = -spin
  })

  return (
    <group>
      <mesh geometry={geometry} material={material} castShadow receiveShadow />
      {/* Bottom rail with seal and centre lock */}
      <group ref={bottomRail}>
        <mesh position={[0, 0.03, 0]} material={m.steel} castShadow>
          <boxGeometry args={[DW, 0.05, 0.04]} />
        </mesh>
        <mesh position={[0, 0.005, 0]} material={m.rubber}>
          <boxGeometry args={[DW, 0.012, 0.03]} />
        </mesh>
        {(look.handles ?? 'lock') === 'lock' && (
          <group ref={lock} position={[0, 0.22, 0.012]}>
            <LockHandle material={hardware} />
          </group>
        )}
      </group>
      {/* Side guides */}
      <mesh geometry={guides} material={m.darkSteel} position={[0, 0, zGuide]} castShadow />
      {/* Axle, drum wheels and wall brackets */}
      <group position={[0, yc, zc]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={m.steel}>
          <cylinderGeometry args={[0.022, 0.022, DW + 0.3, 10]} />
        </mesh>
        {[-1, 1].map((side, i) => (
          <mesh key={side} position={[side * (DW / 2 - 0.02), 0, 0]} ref={(el) => void (discs.current[i] = el)} geometry={drumWheelGeometry} material={m.darkSteel} />
        ))}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (DW / 2 + 0.13), 0, (zGuide - zc) / 2 + 0.05]} material={m.darkSteel} castShadow>
            <boxGeometry args={[0.008, 0.36, 0.42]} />
          </mesh>
        ))}
        {look.opener && look.opener !== 'none' && (
          <group position={[-(DW / 2 + 0.3), -0.02, 0]}>
            <mesh castShadow material={openerWhite}>
              <boxGeometry args={[0.28, 0.24, 0.22]} />
            </mesh>
            <mesh position={[0, -0.08, 0.112]} material={statusLight}>
              <boxGeometry args={[0.05, 0.02, 0.004]} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  )
}

// ----------------------------------------------------------------- tilt

export function TiltDoor({
  look,
  W,
  H,
  isOpen,
  drive,
  t,
  m,
}: {
  look: DoorLook
  W: number
  H: number
  isOpen: boolean
  drive?: Drive
  t: SceneTextures
  m: HouseMaterials
}) {
  const material = useDoorMaterial(look, t)
  const hardware = useHardwareMaterial(look.hardwareColor)
  const travel = useTravel(isOpen, drive)
  const thickness = thicknessFor(look.insulation) + 0.01
  const kind = look.opener ?? 'belt'
  // The top rollers sit just under the head lining, so the level door slides
  // out beneath it, and the closed door reaches up behind it. The panel is
  // narrower than the lined opening it swings out through.
  const DW = W - 0.1
  const rollerY = H - 0.06 - thickness / 2
  const above = 0.085
  const foot = 0.008
  const DH = rollerY + above - foot
  const link = useMemo(() => tiltLinkage(rollerY - foot), [rollerY])
  const pivotY = rollerY - link.pivot
  const armX = DW / 2 + 0.005
  const trackX = DW / 2 + 0.06
  const railY = H + 0.17
  const railFront = -WALL_T - 0.22
  const railLength = link.travel + 0.4
  const tail = 0.16
  const door = useRef<THREE.Group>(null)
  const arms = useRef<THREE.Group>(null)
  const springs = useRef<Array<THREE.Mesh | null>>([])
  const openerArm = useRef<THREE.Mesh>(null)
  const trolleyZ = useRef(DOOR_Z - 0.4)

  const track = useGeometry(() => {
    const path = [new THREE.Vector2(rollerY, -WALL_T - 0.005), new THREE.Vector2(rollerY, DOOR_Z - link.travel - 0.1)]
    return join([channel(path, trackX, 1), channel(path, -trackX, -1)])
  }, [rollerY, trackX, link])
  const frame = useGeometry(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const side of [-1, 1]) {
      // A steel post behind each jamb carries the pivot and the track; a hanger holds its far end.
      parts.push(boxAt(0.05, rollerY + 0.06, 0.03, side * (trackX + 0.03), (rollerY + 0.06) / 2, -WALL_T - 0.016))
      parts.push(boxAt(0.03, H + 0.54 - rollerY, 0.004, side * (trackX + 0.012), (H + 0.54 + rollerY) / 2, DOOR_Z - link.travel - 0.05))
      parts.push(boxAt(0.08, 0.05, 0.07, side * (trackX + 0.03), 0.12, DOOR_Z - 0.03))
    }
    return join(parts)
  }, [H, rollerY, trackX, link])
  // Both side arms as one part: they turn together about the jamb pivots, a short tail past each for the spring.
  const armPair = useGeometry(
    () =>
      join(
        [-1, 1].flatMap((side) => [
          boxAt(0.006, link.arm + tail + 0.04, 0.036, side * armX, (tail - link.arm) / 2, 0),
          rodAt(0.014, 0.07, side * (armX + 0.03), 0, 0),
          rodAt(0.006, 0.07, side * (armX + 0.03), tail, 0, 6),
        ])
      ),
    [link, armX]
  )
  const rollers = useGeometry(() => {
    const y = DH / 2 - above
    return join([-1, 1].flatMap((side) => [rodAt(0.006, 0.06, side * (DW / 2 + 0.03), y, 0, 6), rodAt(0.022, 0.016, side * trackX, y, 0, 12)]))
  }, [DW, DH, trackX])
  const spring = useGeometry(() => helixGeometry(1, 0.02, 0.0035, 34, 8).rotateZ(Math.PI / 2), [])
  const hung = look.windows !== 'none'
  const coach = useGeometry(
    () => (look.handles === 'decorative' ? coachGeometry(DW, { y: 1.0 - foot - DH / 2, length: 0.3 }, [0.28 - DH / 2, hung ? DH / 2 - 0.83 : DH / 2 - 0.28]) : null),
    [look.handles, DW, DH, hung]
  )

  const placed = useMemo(() => ({ at: NaN }), [link, DH, DW, kind]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(() => {
    const p = travel.current.eased
    if (placed.at === p) return
    placed.at = p
    reflect(material, PAINT_REFLECTION * THREE.MathUtils.lerp(1, 0.6, p))
    const pose = tiltPose(link, p)
    const sin = Math.sin(pose.angle)
    const cos = Math.cos(pose.angle)
    const rollerZ = DOOR_Z - pose.in
    if (door.current) {
      const middle = DH / 2 - above
      door.current.position.set(0, rollerY - middle * cos, rollerZ + middle * sin)
      door.current.rotation.x = -pose.angle
    }
    // From the jamb pivot to the pin on the door: always one arm's length.
    const dy = rollerY - link.pin * cos - pivotY
    const dz = rollerZ + link.pin * sin - DOOR_Z
    const turn = Math.atan2(-dz, -dy)
    if (arms.current) arms.current.rotation.x = turn
    // Counterbalance springs: stretched while the door is down, let go as it lifts.
    const pull = new THREE.Vector3(0, pivotY + tail * Math.cos(turn), DOOR_Z + tail * Math.sin(turn))
    springs.current.forEach((sp, i) => {
      if (!sp) return
      const x = (i === 0 ? -1 : 1) * (armX + 0.055)
      placeAlong(sp, new THREE.Vector3(x, 0.14, DOOR_Z - 0.03), pull.setX(x))
    })
    if (openerArm.current) {
      const top = new THREE.Vector3(0, rollerY + (above - 0.03) * cos, rollerZ - (above - 0.03) * sin)
      const y = railY - 0.06
      trolleyZ.current = top.z - trolleyLead(0.32, y - top.y)
      placeAlong(openerArm.current, new THREE.Vector3(0, y, trolleyZ.current), top)
    }
  })

  return (
    <group>
      <group ref={door}>
        <SectionFace width={DW} height={DH} thickness={thickness} look={look} material={material} windows={hung} rows={3} />
        {(look.handles ?? 'lock') === 'lock' && (
          <group position={[0, 1.0 - foot - DH / 2, thickness / 2]}>
            <LockHandle material={hardware} />
          </group>
        )}
        {coach && <mesh geometry={coach} material={hardware} position={[0, 0, thickness / 2]} castShadow />}
        <mesh geometry={rollers} material={m.steel} />
      </group>
      <group ref={arms} position={[0, pivotY, DOOR_Z]}>
        <mesh geometry={armPair} material={m.darkSteel} castShadow />
      </group>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(el) => void (springs.current[i] = el)} geometry={spring} material={m.darkSteel} />
      ))}
      <mesh geometry={track} material={m.steel} castShadow />
      <mesh geometry={frame} material={m.darkSteel} />
      <Opener kind={kind} y={railY} frontZ={railFront} length={railLength} trolleyZ={trolleyZ} m={m} />
      {kind !== 'none' && <mesh ref={openerArm} geometry={armGeometry} material={m.darkSteel} castShadow />}
    </group>
  )
}
