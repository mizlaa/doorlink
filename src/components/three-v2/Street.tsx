'use client'

import { memo, useMemo } from 'react'
import * as THREE from 'three'
import type { GateKind } from './GateScene'
import { STREET } from './gateLayout'
import { seeded } from './geometry'
import { NeighbourHouse } from './House'
import { GroundSection, groundStrip } from './Landscape'
import type { HouseMaterials } from './materials'
import { MergeStatic } from './merge'
import { boxAt, useGeometry } from './mesh'
import { Parts } from './gateParts'
import { addDistantTree, addGumTree, addShrub, addTuft, emptyPlantSet, Plants } from './Plants'
import { TIERS, type Tier } from './quality'

/**
 * The street outside a gate or fence, and the yard inside it: footpath,
 * nature strip, kerb and gutter, road, and the houses opposite. The
 * boundary is z = 0; the camera stands inside the property (+z).
 */

const ROAD_Y = -0.12
const LINE = 0.0185

/** The layback where a driveway crosses the kerb: a slope down to the gutter. */
function layback(width: number): THREE.BufferGeometry {
  const deep = STREET.kerb - STREET.road[0]
  const g = boxAt(width, 0.2, deep, 0, -0.084, STREET.kerb - deep / 2)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) if (p.getY(i) > -0.08 && p.getZ(i) < STREET.kerb - deep / 2) p.setY(i, ROAD_Y + 0.012)
  g.computeVertexNormals()
  return g
}

export const Street = memo(function Street({
  kind,
  openingW,
  keepClear,
  depth,
  postW,
  m,
  tier,
  section,
}: {
  kind: GateKind
  /** Width of the opening, or of the run for a fence. */
  openingW: number
  /** Strip along the inside of the fence a sliding gate needs. */
  keepClear: [number, number] | null
  depth: number
  postW: number
  m: HouseMaterials
  tier: Tier
  /** Where the 2D elevation cuts the ground. */
  section: number
}) {
  const driveW = kind === 'fence' ? 0 : kind === 'pedestrian' ? 1.1 : openingW
  // Only a driveway crosses the kerb; a garden path stops at the footpath.
  const crossover = kind === 'sliding' || kind === 'swing' ? driveW + 0.6 : 0
  const nearLawn = useGeometry(() => groundStrip(STREET.kerb, 120), [])
  const farLawn = useGeometry(() => groundStrip(-130, STREET.farKerb), [])

  const plants = useMemo(() => {
    const set = emptyPlantSet()
    const rand = seeded(41)
    const edge = openingW / 2 + postW
    const clear = (x: number, margin: number) => !keepClear || x < keepClear[0] - margin || x > keepClear[1] + margin
    if (kind !== 'fence') {
      // A border of strappy grass along the inside of the fence, away from the leaf, its motor and its run.
      const tufts = Math.round(TIERS[tier].grassTufts * 0.4)
      for (let i = 0; i < tufts; i++) {
        const x = (rand() < 0.5 ? -1 : 1) * (edge + 0.7 + rand() * 5.5)
        const at = new THREE.Vector3(x, 0, 0.3 + rand() * 0.5)
        const height = 0.3 + rand() * 0.2
        if (clear(x, 0.4)) addTuft(set, at, height, 700 + i)
      }
      addShrub(set, 'shrub', new THREE.Vector3(-edge - 2.4, 0, 0.75), 0.42, 61)
      addShrub(set, 'bottlebrush', new THREE.Vector3(-edge - 3.7, 0, 0.8), 0.48, 64)
      if (clear(edge + 3.2, 0.6)) addShrub(set, 'bottlebrush', new THREE.Vector3(edge + 3.2, 0, 0.8), 0.48, 62)
    }
    return set
  }, [kind, openingW, postW, keepClear, tier])

  return (
    <group>
      <mesh geometry={nearLawn} material={m.lawn} receiveShadow />
      <mesh geometry={farLawn} material={m.lawn} receiveShadow />
      <GroundSection z={section} />
      <Parts
        material={m.concrete}
        castShadow={false}
        deps={[driveW, crossover, depth, keepClear]}
        make={() => {
          const [pathNear, pathFar] = STREET.footpath
          const parts = [
            boxAt(200, 0.06, pathNear - pathFar, 0, -0.02, (pathNear + pathFar) / 2),
            boxAt(200, 0.06, STREET.farFootpath[0] - STREET.farFootpath[1], 0, -0.02, (STREET.farFootpath[0] + STREET.farFootpath[1]) / 2),
          ]
          // Kerb and gutter, near (in two lengths, either side of the driveway) and far.
          const side = 100 - crossover / 2
          for (const s of crossover ? [-1, 1] : [0]) {
            const length = s ? side : 200
            const x = s * (crossover / 2 + side / 2)
            parts.push(boxAt(length, 0.2, STREET.kerb - STREET.gutter, x, -0.098, (STREET.kerb + STREET.gutter) / 2))
            parts.push(boxAt(length, 0.1, STREET.gutter - STREET.road[0], x, ROAD_Y - 0.042, (STREET.gutter + STREET.road[0]) / 2))
          }
          parts.push(boxAt(200, 0.2, 0.15, 0, -0.098, STREET.farKerb + 0.075), boxAt(200, 0.1, 0.35, 0, ROAD_Y - 0.042, STREET.farKerb + 0.325))
          if (driveW) {
            const out = crossover ? STREET.kerb : pathNear
            parts.push(boxAt(driveW, 0.06, depth - out, 0, -0.014, (depth + out) / 2))
          }
          if (crossover) {
            // The crossover flares a little past the driveway where it meets the kerb.
            parts.push(boxAt(crossover, 0.06, pathFar - STREET.kerb, 0, -0.0145, (pathFar + STREET.kerb) / 2), layback(crossover))
          }
          // The strip footing a sliding gate's track is bolted to.
          if (keepClear) parts.push(boxAt(keepClear[1] - keepClear[0], 0.06, 0.34, (keepClear[0] + keepClear[1]) / 2, -0.018, 0.33))
          return parts
        }}
      />
      {/* Saw-cut joints, so the paving reads as poured in bays. */}
      <Parts
        material={m.darkSteel}
        castShadow={false}
        deps={[driveW, depth]}
        make={() => {
          const parts: THREE.BufferGeometry[] = []
          const line = (w: number, d: number, x: number, z: number, y = LINE) => parts.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z))
          for (let x = -13.5; x <= 13.5; x += 1.5) if (Math.abs(x) > driveW / 2) line(0.01, 1.2, x, -0.9, 0.0125)
          if (driveW > 2) for (let z = 3; z < depth; z += 3) line(driveW, 0.01, 0, z)
          return parts
        }}
      />
      <Parts material={m.asphalt} castShadow={false} deps={[]} make={() => [boxAt(200, 0.06, STREET.road[0] - STREET.farKerb - 0.5, 0, ROAD_Y - 0.03, (STREET.road[0] + STREET.farKerb + 0.5) / 2)]} />
      <Plants set={plants} m={m} shadows={TIERS[tier].foliageShadows} />
    </group>
  )
})

/** What the 2D elevation leaves out: the street trees, and the houses across the road with a tree line beyond. */
export const FarSide = memo(function FarSide({ m, edge }: { m: HouseMaterials; edge: number }) {
  const far = useMemo(() => {
    const set = emptyPlantSet()
    const rand = seeded(9)
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2
      const r = 42 + rand() * 18
      addDistantTree(set, new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), 8 + rand() * 7, 400 + i)
    }
    // On the nature strip this side, never in line with the opening.
    const verge = (STREET.kerb + STREET.footpath[1]) / 2
    addGumTree(set, new THREE.Vector3(-edge - 5.6, 0, verge), 7, 63)
    addGumTree(set, new THREE.Vector3(edge + 6.4, 0, verge), 7.6, 65)
    addGumTree(set, new THREE.Vector3(-17, 0, -11.6), 8, 600)
    addGumTree(set, new THREE.Vector3(14.5, 0, -11.6), 8.5, 601)
    return set
  }, [edge])
  const z = STREET.farHouses
  return (
    <group>
      <MergeStatic bakeKey={m.brick.uuid}>
        <NeighbourHouse position={[-7.4, 0, z]} width={12} depth={12} m={m} doorColor="#e7e4dc" />
        <NeighbourHouse position={[8, 0, z - 0.6]} width={12} depth={12} m={m} doorColor="#5a5d5f" />
        {[-7.4, 8].map((x) => (
          <mesh key={x} position={[x - 2.8, -0.014, (z + STREET.farKerb) / 2]} material={m.concrete} receiveShadow>
            <boxGeometry args={[4.8, 0.06, STREET.farKerb - z]} />
          </mesh>
        ))}
      </MergeStatic>
      <Plants set={far} m={m} shadows={false} />
    </group>
  )
})
