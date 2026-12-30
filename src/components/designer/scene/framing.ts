import type { GateLook } from '@/components/three-v2/GateScene'
import { gateLayout, heightLineSide, LABEL_ROOM_PX, NARROW_PX, slideLayout } from '@/components/three-v2/gateLayout'
import { shutterLayout } from '@/components/three-v2/shutterLayout'

/** The 3D view's vertical field of view: a wide lens from close in, like a phone photo from the driveway. */
export const FOV_3D = 52

/**
 * What the designer's camera frames, for any product. The rig is the same
 * for garage doors, gates, fences and shutters; only this description
 * changes, so a fix to the viewer reaches every product.
 *
 * Distances are metres, angles degrees. "Fit" boxes are the area the
 * opening view must show (already including the margin around the
 * product), at the 3D lens and the 2D long lens respectively.
 */
export interface RigFraming {
  /** Reframe gently when this changes (product or size). */
  key: string
  /** The 3D orbit pivot. */
  centre: [number, number, number]
  /** Width × height that must fit in the opening 3D view. */
  fit3d: [number, number]
  /** Eye height of the opening 3D view. */
  eye: number
  /** The opening 3D view's angle from straight on (positive: from the right). */
  azimuth: number
  /** 3D orbit limits. */
  polar: [number, number]
  azimuthRange: [number, number]
  /** Width × height of the 2D elevation, and where its middle is across. */
  fit2d: [number, number]
  centreX2d: number
  /** Where the ground sits in the 2D frame: 0.76 puts it near the bottom with the product above. */
  ground2d: number
  /** How far panning may move the 2D view centre. */
  panX: [number, number]
  panMaxY: number
  /** In 2D only things within this distance in front of the product are drawn (no trees across the elevation). */
  clipDepth: number
  /** The closest the 3D camera may come (pinch or wheel), so the product never fills the screen as a blur. */
  minDistance?: number
  /**
   * Both ends of a long run (a fence, or a sliding gate with its run-back), which the opening 3D view must show whole. At
   * an angle the near end looks larger than its width alone says, so the
   * view is fitted to where the ends land in the picture.
   */
  ends?: [number, number]
  /** Distance of the opening 3D view, once worked out for the viewer's shape (see framingFor). */
  radius?: number
  /** What the 2D elevation must show from side to side and bottom to top, and the side its height line stands on in a viewer this wide. */
  sheet?: { from: number; to: number; label: (viewerPx: number) => -1 | 1; base: number; top: number }
  /** How the opening views differ in an upright viewer (a phone held up, full screen). */
  tall?: Partial<Pick<RigFraming, 'centre' | 'fit3d' | 'azimuth' | 'fit2d' | 'centreX2d' | 'ground2d' | 'sheet' | 'ends'>>
  /** The camera stays inside the block's fences: half its width, and how far back it runs. */
  block?: { half: number; depth: number }
}

/** Narrower than this (width over height), a viewer is framed as upright. */
const TALL = 0.8

/** The framing for a viewer's shape, and its width in pixels (the 2D labels are drawn at a fixed size). */
export function framingFor(framing: RigFraming, aspect: number, widthPx = 1000): RigFraming {
  let f: RigFraming = aspect < TALL && framing.tall ? { ...framing, ...framing.tall } : framing
  if (f.sheet) {
    const { from, to } = f.sheet
    const label = f.sheet.label(widthPx)
    const room = Math.min(0.4, LABEL_ROOM_PX / widthPx)
    const width = Math.max(f.fit2d[0], (to - from) / (1 - room))
    const lifted = liftSheet(f, f.sheet, width, aspect, widthPx / aspect)
    let centreX2d = (from + to) / 2 + (label * width * room) / 2
    if (label > 0 && widthPx < NARROW_PX) {
      // Move across, as far as there is room to, so the height line stands clear of the 2D/3D switch.
      const pxPerMetre = widthPx / Math.max(width, lifted.fit2d[1] * aspect)
      const right = widthPx / 2 + (to - centreX2d) * pxPerMetre + LABEL_ROOM_PX
      const left = widthPx / 2 + (from - centreX2d) * pxPerMetre
      centreX2d += Math.max(0, Math.min(left, right - (widthPx - SWITCH_PX))) / pxPerMetre
    }
    f = { ...f, ...lifted, centreX2d }
  }
  return f.ends ? { ...f, ...fitEnds(f, f.ends, aspect) } : f
}

/** Height the viewer's own buttons and the width line above them take at the foot of the 2D view, pixels. */
const FOOT_PX = 104

/** Width of the 2D/3D switch and its margins, pixels. */
const SWITCH_PX = 108

/** Raises the product in a low viewer (a phone held upright), so its width line clears the buttons at the bottom. */
function liftSheet(f: RigFraming, { base, top }: { base: number; top: number }, width: number, aspect: number, heightPx: number): Pick<RigFraming, 'fit2d' | 'ground2d'> {
  const foot = Math.min(0.5, FOOT_PX / heightPx)
  let height = Math.max(f.fit2d[1], width / aspect)
  let ground = f.ground2d
  for (let i = 0; i < 8; i++) {
    ground = Math.min(f.ground2d, 1 - 2 * (foot - base / height))
    height = Math.max(height, top / (0.96 - (1 - ground) / 2))
  }
  return { fit2d: [width, height], ground2d: ground }
}

/** How far across the picture a point on the boundary lands, -1 to 1 edge to edge, from the opening 3D view. */
export function acrossView(framing: Pick<RigFraming, 'centre' | 'eye'>, x: number, y: number, radius: number, azimuth: number, aspect: number): number {
  const [cx, cy, cz] = framing.centre
  const turn = (azimuth * Math.PI) / 180
  const up = Math.min(0.5, Math.max(-0.5, (framing.eye - cy) / radius))
  const flat = Math.sqrt(1 - up * up)
  const [dx, dy, dz] = [x - cx, y - cy, -cz]
  const right = dx * Math.cos(turn) - dz * Math.sin(turn)
  const depth = radius - (dx * Math.sin(turn) * flat + dy * up + dz * Math.cos(turn) * flat)
  return right / (Math.max(0.01, depth) * Math.tan((FOV_3D * Math.PI) / 360) * aspect)
}

/** The nearest view, at the framing's angle, with both ends of a run the same small margin in from the edges. */
function fitEnds(f: RigFraming, [from, to]: [number, number], aspect: number): Pick<RigFraming, 'centre' | 'radius' | 'azimuth'> {
  const EDGE = 0.93
  let azimuth = f.azimuth
  let centre = f.centre
  let radius = 0
  const least = f.fit3d[1] / (2 * Math.tan((FOV_3D * Math.PI) / 360))
  const furthest = maxRadius(f)
  for (let pass = 0; pass < 6; pass++) {
    // Looking along x at the middle of what is seen, not of what is there: the near end needs more room.
    const aim = (r: number) => {
      let [low, high] = [from, to]
      for (let i = 0; i < 24; i++) {
        const x = (low + high) / 2
        const view = { eye: f.eye, centre: [x, f.centre[1], f.centre[2]] as [number, number, number] }
        const off = acrossView(view, from, 0, r, azimuth, aspect) + acrossView(view, to, 0, r, azimuth, aspect)
        if (off > 0) low = x
        else high = x
      }
      const x = (low + high) / 2
      const view = { eye: f.eye, centre: [x, f.centre[1], f.centre[2]] as [number, number, number] }
      return { centre: view.centre, reach: Math.max(-acrossView(view, from, 0, r, azimuth, aspect), acrossView(view, to, 0, r, azimuth, aspect)) }
    }
    let [near, far] = [Math.min(furthest, Math.max(least, f.minDistance ?? 0)), furthest]
    if (aim(near).reach <= EDGE) far = near
    for (let i = 0; i < 24; i++) {
      const r = (near + far) / 2
      if (aim(r).reach > EDGE) near = r
      else far = r
    }
    radius = far
    centre = aim(radius).centre
    // Not so far round that the side fence comes between.
    const limit = azimuthLimits({ ...f, centre }, radius)[1] - 0.5
    if (azimuth <= limit) break
    azimuth = Math.max(0, limit)
  }
  return { centre, radius, azimuth }
}

/** The furthest the 3D camera may stand without passing the back of the block. */
export function maxRadius(framing: RigFraming): number {
  return framing.block ? framing.block.depth - 1 - framing.centre[2] : Infinity
}

/** The orbit's limits (degrees) at a distance: tighter further back, where the side fences would come between. */
export function azimuthLimits(framing: RigFraming, radius: number): [number, number] {
  const [low, high] = framing.azimuthRange
  if (!framing.block) return [low, high]
  const room = framing.block.half - 0.5
  const reach = (metres: number) => (Math.asin(Math.min(1, Math.max(0.05, metres / radius))) * 180) / Math.PI
  return [Math.max(low, -reach(room + framing.centre[0])), Math.min(high, reach(room - framing.centre[0]))]
}

/** The approved garage framing: the house from the driveway, the door large and low in frame. */
export function garageFraming(doorW: number, doorH: number): RigFraming {
  return {
    key: `garage:${doorW}:${doorH}`,
    centre: [0, doorH + 0.3, 0],
    fit3d: [doorW / 0.44, doorH / 0.36],
    eye: 1.62,
    azimuth: 13,
    polar: [70, 100],
    azimuthRange: [-58, 58],
    fit2d: [doorW + 2.4, doorH + 2.5],
    centreX2d: 0,
    ground2d: 0.76,
    panX: [-(doorW / 2 + 2.5), doorW / 2 + 2.5],
    panMaxY: doorH + 2.4,
    clipDepth: 6.2,
    // Upright: the door and both piers across the width, the house above.
    tall: { fit3d: [doorW / 0.8, doorH / 0.36], azimuth: 9, fit2d: [doorW + 1.2, doorH + 2.5], ground2d: 0.62 },
  }
}

/**
 * Gates, fences and shutters. The opening view shows the whole
 * installation: a sliding gate with its run-back, swing leaves with room
 * to open towards the camera, a fence run end to end, a shutter in its
 * frame with the box above.
 */
export function gateFraming(look: Pick<GateLook, 'kind' | 'widthM' | 'heightM' | 'leaves' | 'opensOut' | 'slidesLeft' | 'slatM'>): RigFraming {
  const w = look.widthM
  const h = look.heightM
  const label = (viewerPx: number) => heightLineSide(look, viewerPx)
  const key = `${look.kind}:${w}:${h}:${look.leaves}:${look.opensOut ? 'out' : 'in'}:${look.slidesLeft ? 'left' : 'right'}`

  if (look.kind === 'shutter' || look.kind === 'shop') {
    // The opening sits on a wall: a window up it, glass doors or a shopfront at ground level. The box adds ~0.35 m above.
    const { sill, guideW, boxH } = shutterLayout(look)
    const top = sill + h + 0.45
    return {
      key,
      centre: [0, sill + h / 2, 0],
      fit3d: [(w + 1.2) / 0.78, (h + 1.0) / 0.72],
      eye: 1.62,
      azimuth: 16,
      polar: [66, 100],
      azimuthRange: [-55, 55],
      minDistance: Math.max(3, h * 1.6),
      // At ground level the width line is drawn under the opening, above the viewer's own buttons.
      fit2d: [w + 1.2, top / (sill ? 0.82 : 0.7)],
      centreX2d: 0,
      ground2d: sill ? 0.72 : 0.46,
      sheet: { from: -w / 2 - guideW - 0.1, to: w / 2 + guideW + 0.1, label, base: sill, top: sill + h + boxH },
      panX: [-(w / 2 + 2), w / 2 + 2],
      panMaxY: top + 1,
      clipDepth: 3.5,
      tall: { fit3d: [(w + 0.5) / 0.86, (h + 1.0) / 0.6], azimuth: 12, fit2d: [w + 0.4, top / 0.82], ground2d: 0.6 },
    }
  }

  // Left and right edges of everything that moves or stands.
  const layout = gateLayout(look)
  let minX = -layout.edge
  let maxX = layout.edge
  let openDepth = 0.5
  if (look.kind === 'sliding') {
    // The leaf runs back behind the fence on a track a little longer than itself.
    const [, trackEnd] = slideLayout(w).track
    if (look.slidesLeft) minX = -trackEnd
    else maxX = trackEnd
  } else if (look.kind === 'swing' || look.kind === 'pedestrian') {
    const leaves = look.kind === 'pedestrian' ? 1 : look.leaves
    openDepth = w / leaves + 0.3
  } else if (look.kind === 'fence') {
    minX = -w / 2 - 0.2
    maxX = w / 2 + 0.2
  }
  const span = maxX - minX
  const middle = (minX + maxX) / 2
  // A motor on a slim post stands out past it; on a pillar it does not.
  const margin = look.kind === 'pedestrian' ? 0.2 : 0.08
  // Upright: the opening, its posts, and beside a sliding gate its motor.
  const beside = look.kind === 'sliding' ? slideLayout(w).motorX + 0.3 : layout.edge + margin
  const plain = layout.edge + margin
  return {
    key,
    // Swing leaves sweep towards the viewer (inward) or away (outward): centre on the sweep.
    centre: [middle, h * 0.5 + (look.kind === 'fence' ? 0.6 : 0.3), look.kind === 'swing' || look.kind === 'pedestrian' ? openDepth * 0.25 * (look.opensOut ? -1 : 1) : 0],
    fit3d: [span / 0.8, (h + 0.9) / 0.6],
    eye: 1.62,
    azimuth: look.kind === 'sliding' ? 20 : 24,
    // Enough to see a leaf swing or a gate run back, never along the fence line or from overhead.
    polar: [64, 96],
    azimuthRange: [-60, 60],
    minDistance: Math.max(3, h * 2, look.kind === 'fence' ? w * 0.4 : 0),
    ends: look.kind === 'fence' || look.kind === 'sliding' ? [minX, maxX] : undefined,
    fit2d: [span + 0.6, (h + 0.5) / 0.66],
    centreX2d: middle,
    sheet: { from: minX - 0.1, to: maxX + 0.1, label, base: 0, top: h + 0.2 },
    // Room under the ground line for the size, and the product near the middle of the sheet.
    ground2d: 0.44,
    panX: [minX - 1.5, maxX + 1.5],
    panMaxY: h + 2,
    clipDepth: openDepth + 4,
    // Upright there is no width to spare: the opening and what drives it, near enough straight on.
    tall: {
      centre: [look.kind === 'sliding' ? (look.slidesLeft ? -0.3 : 0.3) : 0, h * 0.5 + 0.2, 0],
      fit3d: [w + (look.kind === 'sliding' ? 1.8 : 1.2), (h + 0.9) / 0.6],
      azimuth: look.kind === 'sliding' || look.kind === 'fence' ? 7 : 12,
      fit2d: [0, (h + 0.5) / 0.8],
      // Only a fence is shown end to end here.
      ends: look.kind === 'fence' ? [minX, maxX] : undefined,
      sheet: { from: look.slidesLeft ? -beside : -plain, to: look.slidesLeft ? plain : beside, label, base: 0, top: h + 0.2 },
      ground2d: 0.5,
    },
    block: { half: layout.half, depth: layout.depth },
  }
}
