import { useEffect, useMemo, type DependencyList } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { worldBox } from './geometry'

/** Building blocks for parts drawn as one mesh, so a hinge with six pieces is one draw call. */

/** A geometry built from settings and freed when they change or the part goes. */
export function useGeometry<T extends THREE.BufferGeometry | null>(make: () => T, deps: DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(make, deps)
  useEffect(() => () => geometry?.dispose(), [geometry])
  return geometry
}

/** A box (UVs in metres) centred on a point, optionally turned about z. */
export function boxAt(w: number, h: number, d: number, x = 0, y = 0, z = 0, turnZ = 0): THREE.BufferGeometry {
  const g = worldBox(w, h, d)
  if (turnZ) g.rotateZ(turnZ)
  return g.translate(x, y, z)
}

/**
 * Turns the edge faces of thin trim part-way towards the front. Trim a few
 * millimetres proud is thinner than a pixel from the driveway; seen edge-on
 * it would mirror the sky and break up into bright dashes.
 */
export function softenEdges(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const normal = g.attributes.normal as THREE.BufferAttribute
  const n = new THREE.Vector3()
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i)
    if (Math.abs(n.z) > 0.5) continue
    n.z = 1.4
    n.normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  return g
}

/** A cylinder lying along x, centred on a point. */
export function rodAt(radius: number, length: number, x = 0, y = 0, z = 0, sides = 10): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radius, radius, length, sides).rotateZ(Math.PI / 2).translate(x, y, z)
}

/** Joins parts into one geometry and frees them. */
export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const plain = parts.map((part) => {
    const g = part.index ? part.toNonIndexed() : part
    if (g !== part) part.dispose()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name)
    g.clearGroups()
    return g
  })
  const joined = mergeGeometries(plain, false)
  plain.forEach((g) => g.dispose())
  return joined
}

/**
 * A pressed-steel C channel (door track) swept along a path in the plane of
 * x: the open side faces -side. Path points are (y, z).
 */
export function channel(path: THREE.Vector2[], x: number, side: 1 | -1, half = 0.028, depth = 0.046): THREE.BufferGeometry {
  const steel = 0.0025
  // Across the track (x), and off the path's line (n), anticlockwise.
  const outline: Array<[number, number]> = [
    [-depth / 2, -half],
    [depth / 2, -half],
    [depth / 2, half],
    [-depth / 2, half],
    [-depth / 2, half - steel],
    [depth / 2 - steel, half - steel],
    [depth / 2 - steel, -half + steel],
    [-depth / 2, -half + steel],
  ]
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  const frames = path.map((p, i) => {
    const before = path[Math.max(0, i - 1)]
    const after = path[Math.min(path.length - 1, i + 1)]
    const t = after.clone().sub(before).normalize()
    return { p, n: new THREE.Vector2(-t.y, t.x) }
  })
  let run = 0
  const along = path.map((p, i) => (run += i ? p.distanceTo(path[i - 1]) : 0))
  outline.forEach((from, e) => {
    const to = outline[(e + 1) % outline.length]
    const base = positions.length / 3
    frames.forEach(({ p, n }, i) => {
      for (const [cx, cn] of [from, to]) {
        positions.push(x + side * cx, p.x + n.x * cn, p.y + n.y * cn)
        uvs.push(cx + cn, along[i])
      }
      if (!i) return
      const a = base + (i - 1) * 2
      const quad = [a, a + 1, a + 2, a + 1, a + 3, a + 2]
      index.push(...(side < 0 ? quad : quad.reverse()))
    })
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
