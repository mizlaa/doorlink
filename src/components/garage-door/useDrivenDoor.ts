'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { MotionDrive } from '@/lib/motion/drive'
import { useDriveSnapshot } from '@/components/remote/useDrive'
import { settleAfterDrag, dragPosition, DRAG_SLOP } from './drag'

/**
 * The hero door, worked by the same simulated drive as every other preview
 * remote. The drive owns the position; this reads it each frame while it
 * moves, and lets a finger take hold of the door and move it by hand.
 */
export function useDrivenDoor(drive: MotionDrive) {
  const { moving } = useDriveSnapshot(drive)
  const [progress, setProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const grip = useRef<{ y: number; from: number; height: number; moved: boolean } | null>(null)

  useEffect(() => {
    if (!moving) {
      setProgress(drive.position)
      return
    }
    // With reduced motion the door goes straight to where it stops; the
    // handset still says what it is doing on the way.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = requestAnimationFrame(function follow() {
      setProgress(drive.position)
      frame = requestAnimationFrame(follow)
    })
    return () => cancelAnimationFrame(frame)
  }, [drive, moving])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      grip.current = {
        y: event.clientY,
        from: drive.position,
        height: event.currentTarget.clientHeight,
        moved: false,
      }
    },
    [drive]
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const held = grip.current
      if (!held) return
      const up = held.y - event.clientY
      if (!held.moved) {
        if (Math.abs(up) < DRAG_SLOP) return
        // Taking hold of a door that is already moving starts from where it is now.
        held.moved = true
        held.y = event.clientY
        held.from = drive.position
        setIsDragging(true)
        drive.jumpTo(held.from)
        return
      }
      drive.jumpTo(dragPosition(held.from, up, held.height))
      setProgress(drive.position)
    },
    [drive]
  )

  const release = useCallback(() => {
    const held = grip.current
    grip.current = null
    if (!held?.moved) return
    setIsDragging(false)
    if (settleAfterDrag(held.from, drive.position) === 'open') drive.open()
    else drive.close()
  }, [drive])

  return {
    progress,
    isDragging,
    dragHandlers: { onPointerDown, onPointerMove, onPointerUp: release, onPointerCancel: release },
  }
}
