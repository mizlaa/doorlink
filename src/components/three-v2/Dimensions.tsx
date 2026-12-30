'use client'

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/** Size lines drawn on the 2D elevation, like the ones on a shop drawing. */

const INK = '#1c2733'
/** Height of a label at scale 1, metres. */
export const LABEL_HEIGHT = 0.2
// The scene is tone-mapped, which greys a plain white; this comes out white.
const PAPER = new THREE.Color('#ffffff').multiplyScalar(4)

function labelTexture(text: string) {
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  const font = '600 52px system-ui, -apple-system, "Segoe UI", sans-serif'
  if (g) g.font = font
  canvas.width = Math.ceil((g?.measureText(text).width ?? 120) + 44)
  canvas.height = 80
  if (g) {
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.roundRect(0, 0, canvas.width, canvas.height, 26)
    g.fill()
    g.font = font
    // Black, as the lift to white (PAPER) lightens it.
    g.fillStyle = '#000000'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, canvas.width / 2, canvas.height / 2 + 3)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return { texture, width: (canvas.width / canvas.height) * LABEL_HEIGHT }
}

function Bar({ size, at, ink = false }: { size: [number, number]; at: [number, number]; ink?: boolean }) {
  return (
    <mesh position={[at[0], at[1], ink ? 0.001 : 0]} renderOrder={ink ? 21 : 20}>
      <planeGeometry args={size} />
      <meshBasicMaterial color={ink ? INK : PAPER} fog={false} depthTest={false} transparent opacity={ink ? 1 : 0.8} />
    </mesh>
  )
}

/** One measured line from `from` to `to` (level or upright), with its label in the middle. */
export function Dimension({ from, to, z, text, scale = 1 }: { from: [number, number]; to: [number, number]; z: number; text: string; scale?: number }) {
  const label = useMemo(() => labelTexture(text), [text])
  useEffect(() => () => label.texture.dispose(), [label])
  const upright = from[0] === to[0]
  const length = Math.abs(upright ? to[1] - from[1] : to[0] - from[0])
  const middle: [number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  const line = 0.014 * scale
  const halo = 0.036 * scale
  const tick = 0.16 * scale
  return (
    <group position={[0, 0, z]}>
      {[false, true].map((ink) => {
        const t = ink ? line : halo
        return (
          <group key={String(ink)}>
            <Bar ink={ink} at={middle} size={upright ? [t, length] : [length, t]} />
            <Bar ink={ink} at={from} size={upright ? [tick, t] : [t, tick]} />
            <Bar ink={ink} at={to} size={upright ? [tick, t] : [t, tick]} />
          </group>
        )
      })}
      <mesh position={[middle[0], middle[1], 0.002]} renderOrder={22}>
        <planeGeometry args={[label.width * scale, LABEL_HEIGHT * scale]} />
        <meshBasicMaterial map={label.texture} color={PAPER} fog={false} depthTest={false} transparent />
      </mesh>
    </group>
  )
}

/** "4.0 m", or "3.95 m" when the size is not a round tenth. */
export const metres = (m: number) => `${Math.abs(m * 10 - Math.round(m * 10)) < 1e-6 ? m.toFixed(1) : m.toFixed(2)} m`
