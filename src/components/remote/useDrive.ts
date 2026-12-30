'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { MotionDrive, type MotionSettings, type MotionSnapshot } from '@/lib/motion/drive'

/** One drive for the life of the component, kept in step with the design's motor. */
export function useDrive(settings: MotionSettings | null): MotionDrive {
  const [drive] = useState(() => new MotionDrive(settings ?? {}))
  const { realSeconds, powered, partPosition } = settings ?? {
    realSeconds: 14,
    powered: true,
    partPosition: null,
  }
  useEffect(() => {
    drive.configure({ realSeconds, powered, partPosition })
  }, [drive, realSeconds, powered, partPosition])
  return drive
}

export function useDriveSnapshot(drive: MotionDrive): MotionSnapshot {
  return useSyncExternalStore(drive.subscribe, drive.getSnapshot, drive.getSnapshot)
}
