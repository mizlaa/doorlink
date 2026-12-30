'use client'

import { useEffect, useMemo, type ReactNode } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/** Size lines drawn on the 2D elevation, like the ones on a shop drawing. */

const INK = '#101923'
const PAPER = '#ffffff'
/** Height of a label at scale 1, metres, and how tall it is drawn on screen, pixels. */
export const LABEL_HEIGHT = 0.2
export const LABEL_PX = 26

// Four times the drawn size, so the smaller copies the graphics card keeps match it exactly.
const TEXTURE_H = LABEL_PX * 4

function labelTexture(text: string) {
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  const font = `700 ${Math.round(TEXTURE_H * 0.62)}px system-ui, -apple-system, "Segoe UI", sans-serif`
  if (g) g.font = font
  canvas.width = Math.ceil((g?.measureText(text).width ?? TEXTURE_H * 1.5) + TEXTURE_H * 0.5)
  canvas.height = TEXTURE_H
  if (g) {
    g.fillStyle = PAPER
    g.beginPath()
    g.roundRect(0, 0, canvas.width, canvas.height, TEXTURE_H * 0.3)
    g.fill()
    g.font = font
    g.fillStyle = INK
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, canvas.width / 2, canvas.height / 2 + TEXTURE_H * 0.04)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return { texture, width: (canvas.width / canvas.height) * LABEL_HEIGHT }
}

/**
 * Draws its children over the finished picture, after the scene's tone
 * mapping: white stays white and ink stays dark, whatever the light.
 */
export function SizeLines({ children }: { children: ReactNode }) {
  const layer = useMemo(() => new THREE.Scene(), [])
  // After the effect composer, which draws the scene at priority 1.
  useFrame(({ gl, camera }) => {
    const { autoClear } = gl
    gl.autoClear = false
    gl.setRenderTarget(null)
    gl.render(layer, camera)
    gl.autoClear = autoClear
  }, 2)
  return <>{createPortal(children, layer)}</>
}

function Bar({ size, at, ink = false }: { size: [number, number]; at: [number, number]; ink?: boolean }) {
  return (
    <mesh position={[at[0], at[1], 0]} scale={[size[0], size[1], 1]} renderOrder={ink ? 21 : 20}>
      <planeGeometry />
      <meshBasicMaterial color={ink ? INK : PAPER} fog={false} toneMapped={false} depthTest={false} transparent opacity={ink ? 1 : 0.85} />
    </mesh>
  )
}

/** One measured line from `from` to `to` (level or upright), with its label in the middle. Drawn inside SizeLines. */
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
      <mesh position={[middle[0], middle[1], 0]} scale={[label.width * scale, LABEL_HEIGHT * scale, 1]} renderOrder={22}>
        <planeGeometry />
        <meshBasicMaterial map={label.texture} fog={false} toneMapped={false} depthTest={false} transparent />
      </mesh>
    </group>
  )
}

/** "4.0 m", or "3.95 m" when the size is not a round tenth. */
export const metres = (m: number) => `${Math.abs(m * 10 - Math.round(m * 10)) < 1e-6 ? m.toFixed(1) : m.toFixed(2)} m`
