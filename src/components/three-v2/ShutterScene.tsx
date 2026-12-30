'use client'

import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Drive } from './Doors'
import type { GateLook } from './GateScene'
import { Parts, part, useGateHardware, usePanelMaterial, useSurfaces } from './gateParts'
import { seeded } from './geometry'
import { NeighbourHouse, TileRoofBlock } from './House'
import { GroundSection, groundStrip } from './Landscape'
import { reflect, type HouseMaterials } from './materials'
import { MergeStatic } from './merge'
import { boxAt, useGeometry } from './mesh'
import { addShrub, addTuft, emptyPlantSet, Plants } from './Plants'
import { TIERS, type Tier } from './quality'
import { shutterLayout, slatOutline, slatsShowing } from './shutterLayout'

/**
 * A roller shutter fixed to the face of a wall: a house window with a
 * garden bed under it (or glass doors opening onto paving, when it is that
 * tall), or a shopfront at street level with a deeper box and a heavier
 * curtain. z = 0 is the middle of the wall; the outside is +z.
 */

/** One slat (see slatOutline), or the plain strip behind it, across the width. */
function slatGeometry(width: number, pitch: number, depth: number): THREE.BufferGeometry {
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  for (const strip of slatOutline(pitch, depth)) {
    for (let i = 1; i < strip.length; i++) {
      const [a, b] = [strip[i - 1], strip[i]]
      const quad = [
        [-1, a],
        [1, a],
        [1, b],
        [-1, a],
        [1, b],
        [-1, b],
      ] as const
      for (const [s, p] of quad) {
        position.push((s * width) / 2, p.y, p.z)
        normal.push(0, p.ny, p.nz)
        uv.push((s + 1) / 2, p.y / pitch)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}

/** The moving part: interlocked slats above a bottom bar. One instanced mesh; slats wound into the box are not drawn. */
function Curtain({ look, isOpen, drive, material, behind }: { look: GateLook; isOpen: boolean; drive?: Drive; material: THREE.Material; behind: React.RefObject<THREE.Group | null> }) {
  const l = shutterLayout(look)
  const { widthM: w, heightM: h, slatM } = look
  const hardware = useGateHardware(look.hardwareColor)
  const curtain = useRef<THREE.Group>(null)
  const slats = useRef<THREE.InstancedMesh>(null)
  const progress = useRef(0)
  const total = slatsShowing(l, slatM, 0)
  const slat = useGeometry(() => slatGeometry(w + 0.03, slatM, l.slatDepth), [w, slatM, l.slatDepth])

  useLayoutEffect(() => {
    const mesh = slats.current
    if (!mesh) return
    const matrix = new THREE.Matrix4()
    mesh.count = total
    for (let i = 0; i < total; i++) mesh.setMatrixAt(i, matrix.makeTranslation(0, l.bar + i * slatM, 0))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [total, slatM, l.bar, slat, material])

  useFrame((_, delta) => {
    if (!curtain.current || !slats.current) return
    progress.current = drive ? drive.position : THREE.MathUtils.damp(progress.current, isOpen ? 1 : 0, 1.0, delta)
    // Nothing behind a closed curtain can be seen, so it is not drawn.
    if (behind.current) behind.current.visible = progress.current > 0.001
    // It stops with the bottom bar just under the box, as the end stops on the bar make it.
    const rise = progress.current * (h - l.bar)
    curtain.current.position.y = l.sill + rise
    slats.current.count = Math.max(1, slatsShowing(l, slatM, rise))
  })

  return (
    <group ref={curtain} position={[0, l.sill, l.curtainZ]}>
      <instancedMesh ref={slats} args={[slat, material, total]} castShadow receiveShadow />
      <Parts material={material} deps={[w, l.bar, l.slatDepth]} make={() => [part([w + 0.03, l.bar - 0.012, l.slatDepth * 1.7], [0, l.bar / 2 + 0.006, 0]), part([w + 0.03, 0.01, l.slatDepth * 2.3], [0, 0.02, 0])]} />
      {/* Rubber seal along the foot. */}
      <Parts material={hardware.rubber} deps={[w, l.slatDepth]} make={() => [part([w + 0.02, 0.014, l.slatDepth], [0, 0.007, 0])]} />
    </group>
  )
}

/** Folds of cloth, for the edge of a curtain just inside the glass. */
function drape(width: number, height: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(width, height, 28, 1)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / width) * Math.PI * 11) * 0.028)
  g.computeVertexNormals()
  return g.translate(x, y, z)
}

function useRoomMaterials(shop: boolean) {
  const materials = useMemo(() => {
    const inside = (color: string, level: number, extra: THREE.MeshStandardMaterialParameters = {}) => reflect(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }), level)
    return {
      // Seen from within, so only the inner faces are drawn.
      walls: shop
        ? inside('#e9e2d4', 0.3, { side: THREE.BackSide, emissive: '#ffe3b8', emissiveIntensity: 0.3 })
        : inside('#a39a8c', 0.16, { side: THREE.BackSide }),
      floor: inside(shop ? '#8f887c' : '#5e4a38', 0.25),
      fitout: inside(shop ? '#7a5b41' : '#5b4c40', 0.35),
      goods: inside(shop ? '#cda673' : '#b4ab9b', 0.4),
      cloth: inside('#ded6c8', 0.4, { side: THREE.DoubleSide }),
      light: new THREE.MeshStandardMaterial({ color: '#fff1d8', emissive: '#ffe2b4', emissiveIntensity: 1.8 }),
      frame: inside(shop ? '#2f3336' : '#f1f1ee', shop ? 0.5 : 0.6, { roughness: 0.6 }),
      glass: reflect(new THREE.MeshPhysicalMaterial({ color: '#33444d', roughness: 0.04, transparent: true, opacity: shop ? 0.16 : 0.26 }), 1.4),
    }
  }, [shop])
  useEffect(() => () => Object.values(materials).forEach((material) => material.dispose()), [materials])
  return materials
}

/** What a raised shutter uncovers: the window or shopfront, and a room with depth behind it. */
const Behind = memo(function Behind({ look }: { look: GateLook }) {
  const l = shutterLayout(look)
  const { widthM: w, heightM: h } = look
  const { shop, sill, roomDepth, roomH, door } = l
  const r = useRoomMaterials(shop)
  // The glazing is set back to the inside of the wall.
  const z = -0.07
  const roomW = Math.min(w + 1, l.wallW - 0.3)
  const back = -0.13 - roomDepth
  const bays = Math.max(2, Math.round(w / 1.2))
  return (
    <group>
      <mesh material={r.walls} position={[0, roomH / 2 + 0.004, -0.13 - roomDepth / 2]} receiveShadow>
        <boxGeometry args={[roomW, roomH, roomDepth]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, back / 2]} material={r.floor} receiveShadow>
        <planeGeometry args={[roomW, -back]} />
      </mesh>
      <Parts
        material={r.frame}
        deps={[w, h, sill, shop, door, bays]}
        make={() => {
          const t = 0.05
          const parts = [
            part([w, t, 0.07], [0, sill + h - t / 2, z]),
            part([w, shop ? 0.09 : t, 0.07], [0, sill + (shop ? 0.045 : t / 2), z]),
          ]
          if (shop) for (let i = 0; i <= bays; i++) parts.push(part([t, h, 0.07], [-w / 2 + t / 2 + (i * (w - t)) / bays, h / 2, z]))
          else for (const x of [-w / 2 + t / 2, 0, w / 2 - t / 2]) parts.push(part([x ? t : 0.06, h, 0.07], [x, sill + h / 2, z]))
          // Pull handle on the shop's door, the bay nearest the middle.
          if (shop) {
            const post = -w / 2 + t / 2 + (Math.floor(bays / 2) * (w - t)) / bays
            parts.push(part([0.025, Math.min(0.9, h * 0.4), 0.03], [post + 0.12, Math.min(1.1, h * 0.5), z + 0.06]))
          }
          // And on the sliding panel of a house's glass doors.
          if (door) parts.push(part([0.02, 0.24, 0.03], [0, 1.0, z + 0.05]))
          return parts
        }}
      />
      <mesh position={[0, sill + h / 2, z - 0.005]} material={r.glass}>
        <planeGeometry args={[w - 0.08, h - 0.08]} />
      </mesh>
      {shop ? (
        <>
          {/* Counter to one side, shelves along the back, a run of warm lights. */}
          <Parts
            material={r.fitout}
            deps={[roomW, h, back]}
            make={() => {
              const parts = [boxAt(roomW * 0.42, 0.95, 0.5, roomW * 0.2, 0.475, back + 1.05)]
              for (let i = 0; i < 3; i++) parts.push(boxAt(roomW * 0.86, 0.04, 0.3, 0, 0.75 + i * 0.5, back + 0.17))
              return parts
            }}
          />
          <Parts
            material={r.goods}
            deps={[roomW, back]}
            make={() => {
              const parts: THREE.BufferGeometry[] = [boxAt(roomW * 0.44, 0.04, 0.58, roomW * 0.2, 0.97, back + 1.05)]
              const across = Math.max(4, Math.round(roomW / 0.5))
              for (let row = 0; row < 3; row++)
                for (let i = 0; i < across; i++) {
                  if ((i * 5 + row * 3) % 4 === 0) continue
                  const tall = 0.18 + ((i * 7 + row * 5) % 5) * 0.035
                  parts.push(boxAt(0.2 + ((i + row) % 3) * 0.05, tall, 0.2, (((i + 0.5) / across) * 2 - 1) * roomW * 0.41, 0.77 + row * 0.5 + tall / 2, back + 0.17))
                }
              return parts
            }}
          />
          <Parts material={r.light} castShadow={false} deps={[roomW, roomH, back]} make={() => [boxAt(roomW * 0.8, 0.03, 0.12, 0, roomH - 0.04, back * 0.45), boxAt(roomW * 0.8, 0.03, 0.12, 0, roomH - 0.04, back * 0.8)]} />
        </>
      ) : (
        <>
          <Parts
            material={r.cloth}
            deps={[w, h, sill]}
            make={() => {
              const width = Math.max(0.2, w * 0.17)
              const foot = Math.max(0.03, sill - 0.125)
              const top = sill + h + 0.125
              return [-1, 1].map((s) => drape(width, top - foot, s * (w / 2 - width / 2 + 0.03), (foot + top) / 2, z - 0.16))
            }}
          />
          {/* A low cupboard and a picture, so there is something to see in the dim. */}
          <Parts material={r.fitout} deps={[w, back]} make={() => [boxAt(w * 0.6, 0.85, 0.4, w * 0.08, 0.425, back + 0.22), boxAt(w * 0.3, 0.42, 0.03, w * 0.08, 1.62, back + 0.03)]} />
          <Parts material={r.goods} deps={[w, back]} make={() => [boxAt(w * 0.26, 0.36, 0.034, w * 0.08, 1.62, back + 0.032), boxAt(0.14, 0.3, 0.14, -w * 0.12, 1.0, back + 0.22)]} />
        </>
      )}
    </group>
  )
})

export function Shutter({ look, isOpen, drive }: { look: GateLook; isOpen: boolean; drive?: Drive }) {
  const material = usePanelMaterial(look)
  const behind = useRef<THREE.Group>(null)
  const l = shutterLayout(look)
  const { widthM: w, heightM: h } = look
  const { sill, boxH, boxD, guideW, face } = l
  return (
    <group>
      <Parts
        material={material}
        deps={[w, h, sill, boxH, boxD, guideW]}
        make={() => {
          const box = new RoundedBoxGeometry(w + guideW * 2 + 0.03, boxH, boxD, 2, 0.02).translate(0, sill + h + boxH / 2, face + boxD / 2)
          // Guides: a channel the slat ends run in, drawn as its two flanges and back.
          const guides = [-1, 1].flatMap((s) => {
            const x = s * (w / 2 + guideW / 2 + 0.005)
            const y = sill + h / 2
            return [
              part([guideW, h, 0.012], [x, y, l.curtainZ + l.slatDepth * 1.3 + 0.006]),
              part([guideW, h, 0.012], [x, y, face + 0.006]),
              part([0.012, h, l.curtainZ - face + l.slatDepth * 1.3], [x + s * (guideW / 2 - 0.006), y, (face + l.curtainZ + l.slatDepth * 1.3) / 2]),
            ]
          })
          return [box, ...guides]
        }}
      />
      <Curtain look={look} isOpen={isOpen} drive={drive} material={material} behind={behind} />
      <group ref={behind}>
        <Behind look={look} />
      </group>
    </group>
  )
}

/** The wall the shutter is fixed to, the rest of its building, and what stands around it. */
export const ShutterSurroundings = memo(function ShutterSurroundings({ look, m, tier, flat, section }: { look: GateLook; m: HouseMaterials; tier: Tier; flat: boolean; section: number }) {
  const textures = useSurfaces()
  const l = shutterLayout(look)
  const { widthM: w, heightM: h } = look
  const { shop, door, sill, wallW, wallH, wallT, face, roomDepth } = l
  const wall = useMemo(
    () => new THREE.MeshStandardMaterial({ color: shop ? '#c3beb4' : '#c9b497', roughness: 0.95, map: textures.plaster.map, bumpMap: textures.plaster.detail, bumpScale: 0.015 }),
    [shop, textures]
  )
  useEffect(() => () => wall.dispose(), [wall])
  const side = (wallW - w) / 2
  const depth = shop ? 10 : 8
  const kerb = 3.4
  // Garden beds along the wall: one under a window, one each side of the paving in front of doors.
  const bedEnd = wallW / 2 - 0.2
  const beds: Array<[number, number]> = door ? [[-bedEnd, -w / 2 - 0.4], [w / 2 + 0.4, bedEnd]] : [[-bedEnd, bedEnd]]
  // The garden in front of a window; for a shop, only what lies across the road.
  const near = useGeometry(() => groundStrip(-120, shop ? -0.2 : 120), [shop])
  const far = useGeometry(() => (shop ? groundStrip(kerb + 7.5, 120) : null), [shop])

  const plants = useMemo(() => {
    const set = emptyPlantSet()
    if (shop) {
      // Two planters, well outside the opening.
      ;[-1, 1].forEach((s) => addShrub(set, 'shrub', new THREE.Vector3(s * (w / 2 + 1.15), 0.42, face + 0.42), 0.26, 82 + s))
      return set
    }
    // Low planting in the bed, all of it below the sill.
    // In front of doors there is paving instead, with the bed either side of it.
    const paved = door ? w / 2 + 0.55 : 0
    const rand = seeded(97)
    const count = Math.max(4, Math.round((wallW - 0.8) / 0.75))
    for (let i = 0; i < count; i++) {
      const x = (((i + 0.5) / count) * 2 - 1) * (wallW / 2 - 0.5)
      if (paved && Math.abs(x) < paved) continue
      if (i % 3 === 2) for (let k = 0; k < 3; k++) addTuft(set, new THREE.Vector3(x + (k - 1) * 0.16, 0.1, face + 0.5 + rand() * 0.2), 0.3 + rand() * 0.08, 90 + i * 3 + k)
      else addShrub(set, i % 3 ? 'bottlebrush' : 'shrub', new THREE.Vector3(x, 0.08, face + 0.55), 0.25 + rand() * 0.05, 80 + i)
    }
    return set
  }, [shop, door, w, wallW, face])

  return (
    <group>
      {/* Wall in pieces around the opening, and the building's sides, clear of the room behind the glass. */}
      <Parts
        material={wall}
        deps={[w, h, sill, wallW, wallH, side]}
        make={() => {
          const parts = [
            part([side, wallH, wallT], [-(w / 2 + side / 2), wallH / 2, 0]),
            part([side, wallH, wallT], [w / 2 + side / 2, wallH / 2, 0]),
            part([w, wallH - sill - h, wallT], [0, (wallH + sill + h) / 2, 0]),
          ]
          if (sill > 0) parts.push(part([w, sill, wallT], [0, sill / 2, 0]))
          return parts
        }}
      />
      <Parts
        material={shop ? m.render : m.brick}
        deps={[wallW, wallH, depth, roomDepth]}
        make={() => {
          const start = -wallT / 2
          const behind = start - roomDepth - 0.05
          const parts = [boxAt(wallW, wallH, depth + behind, 0, wallH / 2, (behind - depth) / 2)]
          for (const s of [-1, 1]) parts.push(boxAt(0.12, wallH, start - behind, s * (wallW / 2 - 0.06), wallH / 2, (start + behind) / 2))
          parts.push(boxAt(wallW, 0.1, start - behind, 0, wallH - 0.05, (start + behind) / 2))
          return parts
        }}
      />
      {sill > 0 && <Parts material={m.concrete} deps={[w, sill]} make={() => [boxAt(w + 0.12, 0.05, 0.2, 0, sill - 0.025, face + 0.05)]} />}
      <mesh geometry={near} material={m.lawn} receiveShadow />
      {far && <mesh geometry={far} material={m.lawn} receiveShadow />}
      <GroundSection z={section} />

      <MergeStatic bakeKey={`${shop}:${door}:${w}:${wallW}:${wallH}:${m.brick.uuid}:${wall.uuid}`}>
        {shop ? (
          <>
            {/* A parapet with a metal capping, and the shops either side. */}
            <Slab size={[wallW + 0.04, 0.5, depth]} at={[0, wallH + 0.25, -depth / 2 + face]} material={m.render} />
            <Slab size={[wallW + 0.12, 0.06, 0.34]} at={[0, wallH + 0.53, 0]} material={m.colorbond} />
            {[-1, 1].map((s) => (
              <group key={s} position={[s * (wallW / 2 + 3.55), 0, 0]}>
                <Slab size={[7, wallH - 0.25, depth]} at={[0, (wallH - 0.25) / 2, -depth / 2 + face - 0.06]} material={s < 0 ? m.brick : m.renderFeature} />
                <Slab size={[7.04, 0.06, 0.34]} at={[0, wallH - 0.22, -0.06]} material={m.colorbond} />
                <Slab size={[5.2, 2.3, 0.04]} at={[0, 1.4, face - 0.05]} material={m.frame} />
                {[-1.28, 1.28].map((x) => (
                  <Slab key={x} size={[2.46, 2.16, 0.02]} at={[x, 1.4, face - 0.03]} material={m.glass} />
                ))}
              </group>
            ))}
            {/* Footpath to the kerb, gutter and road. */}
            <Slab size={[120, 0.06, kerb + 0.2]} at={[0, -0.02, kerb / 2 - 0.1]} material={m.concrete} />
            <Slab size={[120, 0.2, 0.15]} at={[0, -0.09, kerb + 0.075]} material={m.concrete} />
            <Slab size={[120, 0.1, 0.35]} at={[0, -0.162, kerb + 0.325]} material={m.concrete} />
            <Slab size={[120, 0.06, 7]} at={[0, -0.15, kerb + 4]} material={m.asphalt} />
            {[-1, 1].map((s) => (
              <Slab key={s} size={[0.56, 0.44, 0.46]} at={[s * (w / 2 + 1.15), 0.23, face + 0.42]} material={m.colorbond} />
            ))}
          </>
        ) : (
          <>
            <TileRoofBlock width={wallW} depth={depth + 0.25} cx={0} cz={-depth / 2} y={wallH} m={m} />
            {beds.map(([from, to]) => (
              <group key={from} position={[(from + to) / 2, 0, face]}>
                <Slab size={[to - from, 0.12, 0.9]} at={[0, 0.03, 0.55]} material={m.mulch} />
                <Slab size={[to - from + 0.04, 0.14, 0.012]} at={[0, 0.045, 1.01]} material={m.darkSteel} />
              </group>
            ))}
            {door && <Slab size={[w + 0.7, 0.06, 2.72]} at={[0, -0.02, 1.36]} material={m.concrete} />}
          </>
        )}
      </MergeStatic>
      {!shop && (
        <group visible={!flat}>
          <MergeStatic bakeKey={`${wallW}:${m.brick.uuid}`}>
            {[-1, 1].map((s) => (
              <group key={s} position={[s * (wallW / 2 + 9.5), 0, -3]}>
                <NeighbourHouse position={[0, 0, 0]} width={11} depth={12} m={m} doorColor={s < 0 ? '#e7e4dc' : '#4a4e51'} />
                <Slab size={[5.4, 0.06, 9]} at={[-2.3, -0.014, 4.5]} material={m.concrete} />
              </group>
            ))}
          </MergeStatic>
        </group>
      )}
      <Plants set={plants} m={m} shadows={TIERS[tier].foliageShadows} />
    </group>
  )
})

function Slab({ size, at, material }: { size: [number, number, number]; at: [number, number, number]; material: THREE.Material }) {
  const geometry = useGeometry(() => boxAt(...size), size)
  return <mesh geometry={geometry} material={material} position={at} castShadow receiveShadow />
}
