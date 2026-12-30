'use client'

import { createContext, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

/**
 * Drawing only what has changed.
 *
 * Shadows: the sun and the shadow camera never move, so turning the view
 * needs no new shadow map: it is redrawn only while something in the scene
 * is moving (a door, a gate, a fence going in) or just after a change.
 * Saves a full scene pass on every frame of an orbit.
 *
 * Frames: a viewer that has opted in (RestWhenStill) stops drawing once
 * nothing has moved for a few seconds, and starts again on the next touch,
 * camera move, remote press or design change. Saves the whole scene.
 */
let shadowsUntil = 0
let framesUntil = 0
const sleepers = new Set<() => void>()

/** Something that casts a shadow is moving or has changed: redraw shadows and picture for a while. */
export function wakeShadows(ms = 1500) {
  shadowsUntil = Math.max(shadowsUntil, performance.now() + ms)
  wakeFrames(ms)
}

/** The picture alone has changed (the camera, the light level). */
export function wakeFrames(ms = 1500) {
  framesUntil = Math.max(framesUntil, performance.now() + ms)
  sleepers.forEach((wake) => wake())
}

/** Milliseconds of drawing left before a resting viewer stops. */
export const drawingLeft = () => framesUntil - performance.now()

export function ShadowsOnDemand({ tier }: { tier: string }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useEffect(() => wakeShadows(2500), [tier])
  useFrame(() => {
    if (performance.now() < shadowsUntil) gl.shadowMap.needsUpdate = true
  })
  return null
}

/** Set by a viewer around its Stage when everything that moves in it calls wakeShadows or wakeFrames. */
export const RestContext = createContext(false)

/** Runs a canvas in frameloop="demand", drawing continuously only while something is going on. */
export function RestWhenStill() {
  const invalidate = useThree((s) => s.invalidate)
  const clock = useThree((s) => s.clock)
  const frameloop = useThree((s) => s.frameloop)
  const resting = useRef(false)

  // Time stands still during a rest: a camera flight begun on waking starts
  // at its beginning instead of finding itself already over.
  useEffect(() => {
    const measure = clock.getDelta
    clock.getDelta = function () {
      if (resting.current) this.oldTime = performance.now() - 1000 / 60
      return measure.call(this)
    }
    return () => {
      clock.getDelta = measure
    }
  }, [clock])

  useEffect(() => {
    const wake = () => invalidate()
    sleepers.add(wake)
    // Any press on the page may be about to change the picture, or read it.
    const pressed = () => wakeFrames(3000)
    window.addEventListener('pointerdown', pressed, { capture: true, passive: true })
    window.addEventListener('keydown', pressed, { capture: true, passive: true })
    return () => {
      sleepers.delete(wake)
      window.removeEventListener('pointerdown', pressed, { capture: true })
      window.removeEventListener('keydown', pressed, { capture: true })
    }
  }, [invalidate])
  // Back on screen after a pause.
  useEffect(() => wakeFrames(3000), [frameloop])

  useFrame(() => {
    // Woken by something that didn't say for how long (a resize, a scroll wheel).
    if (resting.current) wakeFrames(1500)
    resting.current = drawingLeft() <= 0
    if (!resting.current) invalidate()
  })
  return null
}
