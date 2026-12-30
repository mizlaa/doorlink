'use client'

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useSceneTextures } from '@/components/three/SceneMaterials'
import type { GateInfill, GateLook } from './GateScene'
import { FENCE_POST, PILLAR } from './gateLayout'
import { reflect } from './materials'
import { join, useGeometry } from './mesh'

/** Materials and parts shared by the gates, fences and shutters. Each part is one mesh per material. */

export const FRAME = 0.05
export const PANEL_DEPTH = 0.05

export type Size3 = [number, number, number]

/** A box centred on a point. Its texture is laid once across each face, as the painted parts expect. */
export function part([w, h, d]: Size3, [x, y, z]: Size3): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z)
}

/**
 * The scene's paint, timber and render textures. Their edges do not match
 * up when repeated, which draws a thin line at every repeat; mirrored,
 * each repeat meets its own edge.
 */
export function useSurfaces() {
  const textures = useSceneTextures()
  return useMemo(() => {
    for (const { map, detail } of [textures.paint, textures.wood, textures.plaster]) {
      for (const t of [map, detail]) {
        if (t.wrapS === THREE.MirroredRepeatWrapping) continue
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping
        t.needsUpdate = true
      }
    }
    return textures
  }, [textures])
}

/** One shared material per look, so a 60-slat fence is not 60 materials. */
export function usePanelMaterial(look: GateLook): THREE.MeshStandardMaterial {
  const textures = useSurfaces()
  const material = useMemo(() => {
    const woodgrain = look.finish === 'woodgrain'
    const surface = woodgrain ? textures.wood : textures.paint
    return reflect(
      new THREE.MeshStandardMaterial({
        color: look.color,
        roughness: look.roughness,
        metalness: look.metalness,
        map: surface.map,
        bumpMap: surface.detail,
        bumpScale: woodgrain ? 0.02 : 0.004,
      }),
      0.85
    )
  }, [look.color, look.roughness, look.metalness, look.finish, textures])
  useEffect(() => () => material.dispose(), [material])
  return material
}

function makeHardware(finish: string) {
  const make = (color: string, roughness: number, metalness: number, level = 0.8) =>
    reflect(new THREE.MeshStandardMaterial({ color, roughness, metalness }), level)
  return {
    /** Hinges and latch, in the chosen hardware colour. */
    finish: make(finish, 0.42, 0.55, 0.9),
    /** Galvanised track, posts and brackets. */
    steel: make('#9aa0a6', 0.5, 0.55),
    rod: make('#d9dde1', 0.28, 0.85, 1),
    dark: make('#34383c', 0.6, 0.25, 0.6),
    /** Motor housing. Generic on purpose: the shortlist beside the preview names real models. */
    motor: make('#d4d7da', 0.5, 0.05),
    nylon: make('#e4e2da', 0.65, 0),
    rubber: make('#1d1e20', 0.9, 0, 0.5),
    pad: make('#b9b5ac', 0.95, 0),
    led: new THREE.MeshStandardMaterial({ color: '#5ccf7a', emissive: '#5ccf7a', emissiveIntensity: 1.4 }),
    lens: make('#4a1418', 0.15, 0, 1.4),
  }
}

export type GateHardware = ReturnType<typeof makeHardware>

export function useGateHardware(finish: string): GateHardware {
  const hardware = useMemo(() => makeHardware(finish), [finish])
  useEffect(() => () => Object.values(hardware).forEach((m) => m.dispose()), [hardware])
  return hardware
}

/** Several parts of one material, drawn as one mesh. Rebuilt when `deps` change and freed when it goes. */
export function Parts({ make, deps, material, ...rest }: { make: () => THREE.BufferGeometry[]; deps: unknown[]; material: THREE.Material } & Omit<React.ComponentProps<'mesh'>, 'geometry' | 'material'>) {
  const geometry = useGeometry(() => join(make()), deps)
  return <mesh geometry={geometry} material={material} castShadow receiveShadow {...rest} />
}

/** Closed-up slats with bevelled edges: both faces of every slat, meeting in a V. Bottom edge on y = 0. */
function closedSlats(width: number, pitch: number, count: number): THREE.BufferGeometry {
  const face = PANEL_DEPTH * 0.225
  const bevel = 0.008
  const root = face - 0.007
  const slope = Math.hypot(bevel, face - root)
  // Up the slat: y, depth, and the way each strip faces.
  const strips = [
    [0, root, bevel, face, -(face - root) / slope, bevel / slope],
    [bevel, face, pitch - bevel, face, 0, 1],
    [pitch - bevel, face, pitch, root, (face - root) / slope, bevel / slope],
  ]
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  for (let i = 0; i < count; i++) {
    for (const side of [1, -1]) {
      for (const [y0, z0, y1, z1, ny, nz] of strips) {
        const corners = [
          [-1, y0, z0],
          [1, y0, z0],
          [1, y1, z1],
          [-1, y0, z0],
          [1, y1, z1],
          [-1, y1, z1],
        ]
        for (const [s, y, z] of corners) {
          position.push((s * side * width) / 2, i * pitch + y, side * z)
          normal.push(0, ny, side * nz)
          uv.push((s + 1) / 2, y / pitch)
        }
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}

/** A framed panel with its infill, from its bottom-left corner. */
export function panelParts(width: number, height: number, infill: GateInfill, framed = true, x = 0, y = 0, z = 0): THREE.BufferGeometry[] {
  const frame = framed ? FRAME : 0
  const innerW = Math.max(0.05, width - frame * 2)
  const innerH = Math.max(0.05, height - frame * 2)
  const parts: THREE.BufferGeometry[] = []
  const add = (size: Size3, [px, py, pz]: Size3) => parts.push(part(size, [x + px, y + py, z + pz]))

  if (framed) {
    add([width, FRAME, PANEL_DEPTH], [width / 2, height - FRAME / 2, 0])
    add([width, FRAME, PANEL_DEPTH], [width / 2, FRAME / 2, 0])
    add([FRAME, innerH, PANEL_DEPTH], [FRAME / 2, height / 2, 0])
    add([FRAME, innerH, PANEL_DEPTH], [width - FRAME / 2, height / 2, 0])
  }

  if (infill === 'slats' || infill === 'spaced-slats') {
    // 65 mm slats; closed-up slats meet in a V joint with no daylight between, spaced ones leave 20 mm.
    const closed = infill === 'slats'
    const gap = closed ? 0.006 : 0.02
    const count = Math.max(1, Math.floor((innerH + gap) / (0.065 + gap)))
    const pitch = innerH / count
    if (closed) parts.push(closedSlats(innerW, pitch, count).translate(x + width / 2, y + frame, z))
    else for (let i = 0; i < count; i++) add([innerW, pitch - gap, PANEL_DEPTH * 0.45], [width / 2, frame + pitch * i + pitch / 2, 0])
  } else if (infill === 'pickets') {
    // 25 mm square pickets at roughly 110 mm centres, under 100 mm apart
    // as pool and balustrade rules expect.
    const count = Math.max(1, Math.round(innerW / 0.11))
    const pitch = innerW / count
    for (let i = 0; i < count; i++) add([0.025, innerH, 0.025], [frame + pitch * i + pitch / 2, height / 2, 0])
    add([innerW, FRAME * 0.7, PANEL_DEPTH * 0.8], [width / 2, height * 0.42, 0])
  } else {
    add([innerW, innerH, PANEL_DEPTH * 0.3], [width / 2, height / 2, 0])
    // Pressed stiffening ribs, so a solid sheet still reads as made.
    for (const fraction of [0.33, 0.66]) add([innerW, 0.022, PANEL_DEPTH * 0.3 + 0.012], [width / 2, frame + innerH * fraction, 0])
  }
  return parts
}

export function Pillar({ x, height }: { x: number; height: number }) {
  const textures = useSurfaces()
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[PILLAR, height, PILLAR]} />
        <meshStandardMaterial color="#cfc7b8" roughness={0.92} map={textures.plaster.map} bumpMap={textures.plaster.detail} bumpScale={0.02} />
      </mesh>
      <mesh position={[0, height + 0.04, 0]} castShadow>
        <boxGeometry args={[PILLAR + 0.08, 0.08, PILLAR + 0.08]} />
        <meshStandardMaterial color="#a8a091" roughness={0.85} />
      </mesh>
    </group>
  )
}

/** A run of fence panels between posts, panels no wider than 2.4 m. */
export function FenceRun({
  fromX,
  toX,
  height,
  look,
  material,
  sharedPost,
}: {
  fromX: number
  toX: number
  height: number
  look: Pick<GateLook, 'infill'>
  material: THREE.Material
  /** An end that already has a post (a gate post, or the run before), so none is doubled up there. */
  sharedPost?: 'left' | 'right'
}) {
  const start = Math.min(fromX, toX)
  const length = Math.abs(toX - fromX)
  if (length < 0.2) return null
  return (
    <Parts
      material={material}
      deps={[start, length, height, look.infill, sharedPost]}
      make={() => {
        const panels = Math.max(1, Math.ceil(length / 2.4))
        const pitch = length / panels
        const parts: THREE.BufferGeometry[] = []
        for (let i = 0; i <= panels; i++) {
          if ((i === 0 && sharedPost === 'left') || (i === panels && sharedPost === 'right')) continue
          parts.push(part([FENCE_POST, height + 0.06, FENCE_POST], [start + pitch * i, (height + 0.06) / 2, 0]))
        }
        for (let i = 0; i < panels; i++) {
          parts.push(...panelParts(pitch - FENCE_POST, height - 0.05, look.infill, look.infill !== 'solid', start + pitch * i + FENCE_POST / 2, 0.05))
        }
        return parts
      }}
    />
  )
}
