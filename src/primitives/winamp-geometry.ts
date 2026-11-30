import type { ResizeBox } from "@ui-sdk/core"

// Pure layout math shared by the <winamp-window> primitive and the inline
// pre-upgrade layout script in index.html, so both produce the same first frame.

export const LOGICAL_WIDTH = 927
export const MOBILE_LOGICAL_WIDTH = 580
export const LOGICAL_HEIGHT = 442

// Desktop default compact Winamp size (496 x 236 px)
export const COMPACT_WIDTH = 496
export const BASE_SCALE = COMPACT_WIDTH / LOGICAL_WIDTH // 0.53505933
export const COMPACT_HEIGHT = Math.round(LOGICAL_HEIGHT * BASE_SCALE) // 236px

export const MAX_WIDTH = 1240
export const MAX_HEIGHT = 840

// Desktop Full View size
export const FULLVIEW_WIDTH = 760
export const FULLVIEW_HEIGHT = 560

export const MOBILE_BREAKPOINT = 560

export interface WinampGeometryDetail {
  width: number
  height: number
  scale: number
  dW: number
  dH: number
  mobile: boolean
}

export function isMobileViewport(bare?: boolean): boolean {
  if (bare || typeof window === "undefined") return false
  return window.innerWidth <= MOBILE_BREAKPOINT
}

export function mobileCompactDimensions(): { width: number; height: number } {
  const vw = typeof window !== "undefined" ? window.innerWidth : 390
  const width = Math.max(296, Math.min(420, vw - 24))
  const scale = width / MOBILE_LOGICAL_WIDTH
  const height = Math.round(LOGICAL_HEIGHT * scale)
  return { width, height }
}

export function centeredPosition(w: number, h: number): { x: number; y: number } {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280
  const vh = typeof window !== "undefined" ? window.innerHeight : 800
  return {
    x: Math.max(12, Math.round((vw - w) / 2)),
    y: Math.max(44, Math.round((vh - h) / 2)),
  }
}

export function initialBox(bare?: boolean): ResizeBox {
  if (bare) {
    return { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT }
  }
  if (isMobileViewport(false)) {
    const { width, height } = mobileCompactDimensions()
    const pos = centeredPosition(width, height)
    return { ...pos, width, height }
  }
  const pos = centeredPosition(COMPACT_WIDTH, COMPACT_HEIGHT)
  return {
    ...pos,
    width: COMPACT_WIDTH,
    height: COMPACT_HEIGHT,
  }
}

export function computeGeometry(box: ResizeBox, bare?: boolean): WinampGeometryDetail {
  if (bare) {
    return { width: box.width, height: box.height, scale: 1, dW: 0, dH: 0, mobile: false }
  }
  const mobile = isMobileViewport(false)
  if (mobile) {
    const scale = box.width / MOBILE_LOGICAL_WIDTH
    const dH = Math.max(0, box.height / scale - LOGICAL_HEIGHT)
    return { width: box.width, height: box.height, scale, dW: 0, dH, mobile: true }
  }
  const scale = BASE_SCALE
  const dW = Math.max(0, box.width / scale - LOGICAL_WIDTH)
  const dH = Math.max(0, box.height / scale - LOGICAL_HEIGHT)
  return { width: box.width, height: box.height, scale, dW, dH, mobile: false }
}

export function layoutVars(geom: WinampGeometryDetail): string {
  const shadedHeight = Math.round(54 * geom.scale)
  const seekTrackNum = geom.mobile ? 448 : Math.round(639 + geom.dW)
  return `--winamp-scale:${geom.scale.toFixed(6)};--base-dw:${geom.dW.toFixed(2)}px;--base-dh:${geom.dH.toFixed(2)}px;--base-seek-num:${seekTrackNum};--winamp-shaded-h:${shadedHeight}px`
}
