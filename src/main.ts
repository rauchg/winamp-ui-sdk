// 1. UI SDK Agent bridge, before any component registers (honors data-agent-confirm prompts)
import { agent } from "./agent"

// 2. Register @ui-sdk/web Web Component tags (light DOM, zero dependencies)
import "@ui-sdk/web/menubar"
import "@ui-sdk/web/menu"
import "@ui-sdk/web/slider"
import "@ui-sdk/web/toggle"
import "@ui-sdk/web/button"
import "@ui-sdk/web/toolbar"
import "@ui-sdk/web/tabs"
import "@ui-sdk/web/overlays"
import "@ui-sdk/web/events"

import { bindDrag } from "@ui-sdk/core"
import {
  registerShortcut,
  shortcuts,
  toast,
  type UiButtonElement,
  type UiMenuElement,
  type UiSliderElement,
  type UiTabsElement,
  type UiToggleElement,
} from "@ui-sdk/web"
import type { UiMenubarElement } from "@ui-sdk/web/menubar"

// 3. Register custom Winamp primitives (<winamp-window>, <winamp-titlebar>, <winamp-resize-handle>, <winamp-lcd>)
//    built with @ui-sdk/core's definePrimitive + createResize and @ui-sdk/web's createParts
import "./primitives/winamp-window"
import {
  FULLVIEW_HEIGHT,
  FULLVIEW_WIDTH,
  type WinampGeometryDetail,
  type WinampWindowElement,
} from "./primitives/winamp-window"

import { WinampAudioEngine } from "./audio-engine"
import { WinampLcdRenderer, type AnalyzerMode } from "./lcd-renderer"
import { renderApp } from "./app-template"
import { ICONS, updateChassisGeometry } from "./skin-chassis"

const params = new URLSearchParams(window.location.search)
const isBare = params.get("bare") === "1"
if (isBare) {
  document.body.classList.add("bare-mode")
}

// Ensure iOS Safari/WebKit synthesizes click events on non-interactive body/stage taps
document.body.addEventListener("click", () => {})

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const engine = new WinampAudioEngine()
let timeRemainingMode = false
let analyzerMode: AnalyzerMode = "spectrum"
let configDeckVisible = true
let isScrubbingSeek = false

// Media Library filter state
let mlGenreFilter = "ALL"
let mlArtistFilter = "ALL"
let mlAlbumFilter = "ALL"
let searchQuery = ""
let selectedPlIndices = new Set<number>([0])
let lastRenderedTrackSnapshot = ""

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

const app = document.querySelector<HTMLDivElement>("#app")!

if (isBare || !app.firstElementChild) {
  app.innerHTML = renderApp({ bare: isBare })
}

// ============================================================================
// Grab Custom Element References & Wire Interactive Behaviors
// ============================================================================

const winampWin = document.querySelector("#winamp-main") as WinampWindowElement
const menubarEl = document.querySelector("#winamp-menubar") as UiMenubarElement
const chassisSvg = document.querySelector("#chassis-svg") as unknown as SVGSVGElement
const lcdHost = document.querySelector("#winamp-lcd") as HTMLElement
const filePicker = document.querySelector("#winamp-file-picker") as HTMLInputElement

const seekSlider = document.querySelector<UiSliderElement>("#slider-seek")!
const volSlider = document.querySelector<UiSliderElement>("#slider-volume")!
const preampSlider = document.querySelector<UiSliderElement>("#slider-preamp")!
const toggleRepeat = document.querySelector<UiToggleElement>("#toggle-repeat")!
const toggleShuffle = document.querySelector<UiToggleElement>("#toggle-shuffle")!
const toggleMute = document.querySelector<UiToggleElement>("#toggle-mute")!
const btnMuteInner = document.querySelector("#btn-mute-inner") as HTMLButtonElement
const toggleConfig = document.querySelector<UiToggleElement>("#toggle-config")!
const toggleEqPower = document.querySelector<UiToggleElement>("#toggle-eq-power")!
const toggleEqAuto = document.querySelector<UiToggleElement>("#toggle-eq-auto")!

const tabsConfig = document.querySelector<UiTabsElement>("#tabs-config")!
const tabsWorkspace = document.querySelector<UiTabsElement>("#tabs-workspace")!
const configDeckEl = document.querySelector("#wa-config-deck") as HTMLDivElement
const btnEqToggleLabel = document.querySelector("#pl-btn-eq-toggle") as HTMLButtonElement

const ledRepeatEl = document.querySelector("#led-repeat") as SVGGElement
const ledRepeatCore = ledRepeatEl.querySelector(".led-core") as SVGCircleElement
const ledShuffleEl = document.querySelector("#led-shuffle") as SVGGElement
const ledShuffleCore = ledShuffleEl.querySelector(".led-core") as SVGCircleElement

const menuChkRepeat = document.querySelector<HTMLElementTagNameMap["ui-menu-checkbox-item"]>("#menu-chk-repeat")!
const menuChkShuffle = document.querySelector<HTMLElementTagNameMap["ui-menu-checkbox-item"]>("#menu-chk-shuffle")!
const menuChkEq = document.querySelector<HTMLElementTagNameMap["ui-menu-checkbox-item"]>("#menu-chk-eq")!
const menuChkRemaining = document.querySelector<HTMLElementTagNameMap["ui-menu-checkbox-item"]>("#menu-chk-remaining")!
const menuRadAnalyzer = document.querySelector<HTMLElementTagNameMap["ui-menu-radio-group"]>("#menu-rad-analyzer")!

const playlistRows = document.querySelector("#playlist-rows") as HTMLDivElement
const mlTreePane = document.querySelector("#ml-tree-pane") as HTMLElement
const mlArtistsCol = document.querySelector("#ml-artists-col") as HTMLElement
const mlAlbumsCol = document.querySelector("#ml-albums-col") as HTMLElement
const mlTracksTbody = document.querySelector("#ml-tracks-tbody") as HTMLElement
const searchInputEl = document.querySelector("#wa-search-input") as HTMLInputElement
const totalTimePill = document.querySelector("#wa-total-time") as HTMLElement
const agentSnapshotOutput = document.querySelector("#agent-snapshot-output") as HTMLPreElement
const visCanvas = document.querySelector("#wa-vis-canvas") as HTMLCanvasElement
const visCtx = visCanvas.getContext("2d")!

// Reliable outside-tap dismissal on mobile touch & desktop even when tapping non-interactive
// background areas or elements whose pointerdown calls preventDefault() (like sliders/titlebar).
{
  let outsideTouchStart: { x: number; y: number } | null = null
  const isInsideOpenMenuOrMenubar = (e: Event): boolean => {
    for (const node of e.composedPath()) {
      if (node instanceof Element) {
        if (node === menubarEl || menubarEl.contains(node)) return true
        if (node.matches?.('[data-slot="menu-content"]') || node.closest?.('[data-slot="menu-content"]')) {
          return true
        }
      }
    }
    return false
  }

  window.addEventListener(
    "pointerdown",
    (e: PointerEvent) => {
      if (!menubarEl.api.isOpen()) {
        outsideTouchStart = null
        return
      }
      if (isInsideOpenMenuOrMenubar(e)) {
        outsideTouchStart = null
        return
      }
      if (e.pointerType === "touch") {
        outsideTouchStart = { x: e.clientX, y: e.clientY }
      } else {
        menubarEl.api.close()
      }
    },
    { capture: true },
  )

  window.addEventListener(
    "pointerup",
    (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !outsideTouchStart) return
      const start = outsideTouchStart
      outsideTouchStart = null
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 14 && menubarEl.api.isOpen()) {
        menubarEl.api.close()
      }
    },
    { capture: true },
  )

  // Prevent mobile pinch-to-zoom and double-tap zoom on iOS Safari & Android Chrome
  const preventZoomGesture = (e: Event) => {
    e.preventDefault()
  }
  document.addEventListener("gesturestart", preventZoomGesture, { passive: false })
  document.addEventListener("gesturechange", preventZoomGesture, { passive: false })
  document.addEventListener("gestureend", preventZoomGesture, { passive: false })
  document.addEventListener(
    "touchmove",
    (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault()
      }
    },
    { passive: false },
  )
  document.addEventListener(
    "dblclick",
    (e: MouseEvent) => {
      e.preventDefault()
    },
    { passive: false },
  )
}

// Edge-to-edge pill slider pointer geometry powered by @ui-sdk/core's bindDrag
// (document-level pointerup/pointercancel, buttons===0 hover recovery, Escape cancel, rAF coalescing)
function bindEdgeToEdgeSlider(
  sliderEl: UiSliderElement,
  hooks?: { onStart?: () => void; onEnd?: (val: number) => void },
): void {
  const control = sliderEl.querySelector<HTMLElement>("ui-slider-control")
  const track = sliderEl.querySelector<HTMLElement>("ui-slider-track")
  const thumb = sliderEl.querySelector<HTMLElement>("ui-slider-thumb")
  if (!control || !track || !thumb) return

  let stopDrag: (() => void) | undefined

  sliderEl.addEventListener(
    "pointerdown",
    (e: PointerEvent) => {
      if (e.button !== 0) return
      e.stopImmediatePropagation()
      e.preventDefault()

      stopDrag?.()
      stopDrag = undefined

      const startValue = typeof sliderEl.value === "number" ? sliderEl.value : (sliderEl.value[0] ?? 0)
      const trackRect = track.getBoundingClientRect()
      const thumbRect = thumb.getBoundingClientRect()
      const travel = Math.max(1, trackRect.width - thumbRect.width)

      const clickedThumb = e.clientX >= thumbRect.left - 1 && e.clientX <= thumbRect.right + 1
      const grabOffset = clickedThumb ? e.clientX - thumbRect.left : thumbRect.width / 2

      const computeValue = (clientX: number): number => {
        const min = Number(sliderEl.min ?? sliderEl.getAttribute("min") ?? 0)
        const max = Number(sliderEl.max ?? sliderEl.getAttribute("max") ?? 100)
        const step = Number(sliderEl.step ?? sliderEl.getAttribute("step") ?? 1) || 1
        const frac = Math.max(0, Math.min(1, (clientX - grabOffset - trackRect.left) / travel))
        const raw = min + frac * (max - min)
        const snapped = min + Math.round((raw - min) / step) * step
        return Math.max(min, Math.min(max, snapped))
      }

      hooks?.onStart?.()
      sliderEl.setAttribute("data-dragging", "")

      if (!clickedThumb) {
        sliderEl.api.setValue(computeValue(e.clientX))
      }

      stopDrag = bindDrag(control, e, {
        cancelOnEscape: true,
        onMove: ({ x }) => {
          sliderEl.api.setValue(computeValue(x))
        },
        onEnd: (_endEvent, canceled) => {
          stopDrag = undefined
          sliderEl.removeAttribute("data-dragging")
          if (canceled) {
            sliderEl.api.setValue(startValue)
          }
          const finalVal = typeof sliderEl.value === "number" ? sliderEl.value : (sliderEl.value[0] ?? 0)
          hooks?.onEnd?.(finalVal)
          sliderEl.api.focus()
        },
      })
    },
    { capture: true },
  )
}

const lcd = new WinampLcdRenderer(lcdHost, {
  onToggleTimeMode: () => {
    timeRemainingMode = !timeRemainingMode
    menuChkRemaining.checked = timeRemainingMode
  },
  onCycleAnalyzer: () => {
    const order: AnalyzerMode[] = ["spectrum", "oscilloscope", "off"]
    analyzerMode = order[(order.indexOf(analyzerMode) + 1) % order.length]!
    menuRadAnalyzer.value = analyzerMode
  },
})

// Real-time 60fps geometry sync between <winamp-window>, SVG chassis, and LCD canvas!
winampWin.addEventListener("winampgeometry", (ev: Event) => {
  const { dW, dH, mobile } = (ev as CustomEvent<WinampGeometryDetail>).detail
  updateChassisGeometry(chassisSvg, dW, dH, mobile)
  lcd.setLayout(dW, mobile)
})
{
  const initGeom = winampWin.api.getGeometry()
  updateChassisGeometry(chassisSvg, initGeom.dW, initGeom.dH, initGeom.mobile)
  lcd.setLayout(initGeom.dW, initGeom.mobile)
}

function syncLed(groupEl: SVGGElement, coreEl: SVGCircleElement, lit: boolean): void {
  groupEl.setAttribute("data-lit", lit ? "true" : "false")
  coreEl.setAttribute("fill", lit ? "url(#ledLitGrad)" : "url(#ledOffGrad)")
  coreEl.setAttribute("stroke", lit ? "#2c4ba0" : "#686f84")
}

function updateEqSpline(): void {
  const pts = engine.eqGains.map((db, idx) => {
    const x = 8 + (idx / 9) * 144
    const y = 34 - (db / 12) * 26
    return [x, y] as const
  })
  const first = pts[0]
  const last = pts[pts.length - 1]
  if (!first || !last) return
  let d = `M ${first[0]} ${first[1]}`
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]!
    const cur = pts[i]!
    const midX = (prev[0] + cur[0]) / 2
    d += ` C ${midX} ${prev[1]}, ${midX} ${cur[1]}, ${cur[0]} ${cur[1]}`
  }
  const fillD = `${d} L ${last[0]} 68 L ${first[0]} 68 Z`
  document.querySelector("#eq-spline-path")?.setAttribute("d", d)
  document.querySelector("#eq-spline-fill")?.setAttribute("d", fillD)
}

function renderPlaylistAndMediaLibrary(): void {
  const q = searchQuery.trim().toLowerCase()

  // 1. Playlist Editor (escaped + data-agent-hidden on imported local files)
  playlistRows.innerHTML = engine.tracks
    .map((t, i) => {
      if (q && !`${t.artist} ${t.title} ${t.album}`.toLowerCase().includes(q)) return ""
      const selMark = selectedPlIndices.has(i) ? "• " : ""
      const agentAttr = t.fileUrl?.startsWith("blob:") ? " data-agent-hidden" : ""
      return `
        <button type="button" class="wa-pl-row" data-track-idx="${i}" data-current="${i === engine.trackIndex}"${agentAttr}>
          <span>${selMark}${i + 1}. ${escapeHtml(t.artist)} — ${escapeHtml(t.title)}</span>
          <span>${formatDuration(t.duration)}</span>
        </button>`
    })
    .join("")

  playlistRows.querySelectorAll<HTMLButtonElement>(".wa-pl-row").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      const idx = Number(btn.dataset.trackIdx ?? 0)
      if (ev.metaKey || ev.ctrlKey) {
        if (selectedPlIndices.has(idx)) selectedPlIndices.delete(idx)
        else selectedPlIndices.add(idx)
        renderPlaylistAndMediaLibrary()
      } else {
        selectedPlIndices = new Set([idx])
        engine.selectTrack(idx, true)
      }
    })
  })

  // 2. 3-Pane Media Library (integer-indexed filter attributes -> zero attribute injection)
  const genres = ["ALL", ...Array.from(new Set(engine.tracks.map((t) => t.genre)))]
  mlTreePane.innerHTML = `
    <div class="wa-ml-tree-title">Local Media</div>
    ${genres
      .map(
        (g, idx) => `
      <button type="button" class="wa-ml-tree-btn" data-genre-idx="${idx}" data-active="${mlGenreFilter === g}">
        ${g === "ALL" ? `All Audio (${engine.tracks.length})` : escapeHtml(g)}
      </button>`,
      )
      .join("")}
  `
  mlTreePane.querySelectorAll<HTMLButtonElement>("[data-genre-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.genreIdx ?? 0)
      mlGenreFilter = genres[idx] ?? "ALL"
      mlArtistFilter = "ALL"
      mlAlbumFilter = "ALL"
      renderPlaylistAndMediaLibrary()
    })
  })

  const genreMatched = engine.tracks.filter((t) => mlGenreFilter === "ALL" || t.genre === mlGenreFilter)
  const artists = ["ALL", ...Array.from(new Set(genreMatched.map((t) => t.artist)))]
  mlArtistsCol.innerHTML = `
    <div class="wa-col-hdr">Artists (${artists.length - 1})</div>
    ${artists
      .map(
        (a, idx) => `
      <button type="button" class="wa-filter-item" data-artist-idx="${idx}" data-active="${mlArtistFilter === a}">
        ${a === "ALL" ? `All (${artists.length - 1} artists)` : escapeHtml(a)}
      </button>`,
      )
      .join("")}
  `
  mlArtistsCol.querySelectorAll<HTMLButtonElement>("[data-artist-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.artistIdx ?? 0)
      mlArtistFilter = artists[idx] ?? "ALL"
      mlAlbumFilter = "ALL"
      renderPlaylistAndMediaLibrary()
    })
  })

  const artistMatched = genreMatched.filter((t) => mlArtistFilter === "ALL" || t.artist === mlArtistFilter)
  const albums = ["ALL", ...Array.from(new Set(artistMatched.map((t) => t.album)))]
  mlAlbumsCol.innerHTML = `
    <div class="wa-col-hdr">Albums (${albums.length - 1})</div>
    ${albums
      .map(
        (al, idx) => `
      <button type="button" class="wa-filter-item" data-album-idx="${idx}" data-active="${mlAlbumFilter === al}">
        ${al === "ALL" ? `All (${albums.length - 1} albums)` : escapeHtml(al)}
      </button>`,
      )
      .join("")}
  `
  mlAlbumsCol.querySelectorAll<HTMLButtonElement>("[data-album-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.albumIdx ?? 0)
      mlAlbumFilter = albums[idx] ?? "ALL"
      renderPlaylistAndMediaLibrary()
    })
  })

  const finalTracks = engine.tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => {
      if (mlGenreFilter !== "ALL" && track.genre !== mlGenreFilter) return false
      if (mlArtistFilter !== "ALL" && track.artist !== mlArtistFilter) return false
      if (mlAlbumFilter !== "ALL" && track.album !== mlAlbumFilter) return false
      if (q && !`${track.artist} ${track.title} ${track.album}`.toLowerCase().includes(q)) return false
      return true
    })

  mlTracksTbody.innerHTML = finalTracks
    .map(({ track, index }) => {
      const agentAttr = track.fileUrl?.startsWith("blob:") ? " data-agent-hidden" : ""
      return `
      <tr data-ml-play="${index}" data-playing="${index === engine.trackIndex}"${agentAttr}>
        <td>${index + 1}</td>
        <td>${escapeHtml(track.title)}</td>
        <td>${escapeHtml(track.artist)}</td>
        <td>${escapeHtml(track.album)}</td>
        <td>${formatDuration(track.duration)}</td>
        <td>${track.kbps}</td>
      </tr>`
    })
    .join("")

  mlTracksTbody.querySelectorAll<HTMLTableRowElement>("[data-ml-play]").forEach((tr) => {
    tr.addEventListener("click", () => {
      const idx = Number(tr.dataset.mlPlay ?? 0)
      engine.selectTrack(idx, true)
    })
  })

  const lyricsEl = document.querySelector("#wa-lyrics-pane")
  if (lyricsEl) {
    const ct = engine.currentTrack
    const header = `${ct.artist} — ${ct.title}${ct.sunoUrl ? `\nSuno v6: ${ct.sunoUrl}` : ""}\n${"─".repeat(44)}\n`
    lyricsEl.textContent = header + (ct.lyrics ?? "Instrumental / Imported Audio Track")
  }
}

function refreshAgentSnapshot(): void {
  const snap = agent.snapshot()
  agentSnapshotOutput.textContent = JSON.stringify(snap, null, 2)
}

function syncUiFromEngine(): void {
  seekSlider.max = engine.currentTrack.duration
  if (!isScrubbingSeek) {
    seekSlider.value = Math.round(engine.currentTime)
  }
  volSlider.value = Math.round(engine.volume)

  toggleRepeat.pressed = engine.repeat
  menuChkRepeat.checked = engine.repeat
  syncLed(ledRepeatEl, ledRepeatCore, engine.repeat)

  toggleShuffle.pressed = engine.shuffle
  menuChkShuffle.checked = engine.shuffle
  syncLed(ledShuffleEl, ledShuffleCore, engine.shuffle)

  toggleMute.pressed = engine.muted
  btnMuteInner.innerHTML = engine.muted ? ICONS.speakerMuted : ICONS.speakerOn

  toggleEqPower.pressed = engine.eqEnabled
  menuChkEq.checked = engine.eqEnabled
  updateEqSpline()

  const totalSec = engine.tracks.reduce((acc, t) => acc + t.duration, 0)
  totalTimePill.textContent = `${formatDuration(engine.currentTime)} / ${formatDuration(totalSec)}`

  const snapKey = `${engine.trackIndex}:${engine.tracks.map((t) => `${t.id}:${t.duration}`).join("|")}`
  if (snapKey !== lastRenderedTrackSnapshot) {
    lastRenderedTrackSnapshot = snapKey
    renderPlaylistAndMediaLibrary()
  }
}

engine.onChange(syncUiFromEngine)
syncUiFromEngine()

// ============================================================================
// Wire @ui-sdk/web Events
// ============================================================================

bindEdgeToEdgeSlider(seekSlider, {
  onStart: () => {
    isScrubbingSeek = true
  },
  onEnd: (val) => {
    isScrubbingSeek = false
    engine.seek(val)
  },
})

bindEdgeToEdgeSlider(volSlider)

seekSlider.addEventListener("valuechange", (e) => {
  if (e.detail.reason === "imperative") return
  const val = typeof e.detail.value === "number" ? e.detail.value : (e.detail.value[0] ?? 0)
  engine.seek(val)
})
seekSlider.addEventListener("valuecommit", (e) => {
  isScrubbingSeek = false
  const val = typeof e.detail.value === "number" ? e.detail.value : (e.detail.value[0] ?? 0)
  engine.seek(val)
})

volSlider.addEventListener("valuechange", (e) => {
  const val = typeof e.detail.value === "number" ? e.detail.value : (e.detail.value[0] ?? 99)
  engine.setVolume(val)
  if (engine.muted && val > 0) engine.setMuted(false)
})

preampSlider.addEventListener("valuechange", (e) => {
  const val = typeof e.detail.value === "number" ? e.detail.value : (e.detail.value[0] ?? 0)
  if (!engine.eqEnabled) engine.setEqEnabled(true)
  engine.setPreamp(val)
})

toggleRepeat.addEventListener("pressedchange", (e) => engine.setRepeat(e.detail.value))
toggleShuffle.addEventListener("pressedchange", (e) => engine.setShuffle(e.detail.value))
toggleMute.addEventListener("pressedchange", (e) => engine.setMuted(e.detail.value))

document.querySelector("#btn-prev button")!.addEventListener("click", () => engine.previous())
document.querySelector("#btn-play button")!.addEventListener("click", () => void engine.play())
document.querySelector("#btn-pause button")!.addEventListener("click", () => engine.pause())
document.querySelector("#btn-stop button")!.addEventListener("click", () => engine.stop())
document.querySelector("#btn-next button")!.addEventListener("click", () => engine.next())

document.querySelector<UiButtonElement>("#btn-eject")!.addEventListener("action", () => filePicker.click())
document.querySelector("#pl-btn-add")!.addEventListener("click", () => filePicker.click())
filePicker.addEventListener("change", () => {
  if (filePicker.files && filePicker.files.length > 0) {
    void engine.loadFiles(filePicker.files)
  }
})

document.querySelector("#pl-btn-rem")!.addEventListener("click", () => {
  engine.removeTracks(selectedPlIndices)
  selectedPlIndices = new Set([engine.trackIndex])
  lastRenderedTrackSnapshot = ""
  renderPlaylistAndMediaLibrary()
})

document.querySelector("#pl-btn-sel")!.addEventListener("click", () => {
  selectedPlIndices = new Set(engine.tracks.map((_, i) => i))
  renderPlaylistAndMediaLibrary()
})

document.querySelector("#pl-btn-eq-toggle")!.addEventListener("click", () => {
  configDeckVisible = !configDeckEl.hidden ? false : true
  configDeckEl.hidden = !configDeckVisible
  btnEqToggleLabel.textContent = configDeckVisible ? "HIDE EQ" : "SHOW EQ"
})

document.querySelector("#pl-btn-compact")!.addEventListener("click", () => {
  winampWin.api.setFullView(false)
})

searchInputEl.addEventListener("input", () => {
  searchQuery = searchInputEl.value
  renderPlaylistAndMediaLibrary()
})

winampWin.addEventListener("dragover", (e) => e.preventDefault())
winampWin.addEventListener("drop", (e) => {
  e.preventDefault()
  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
    void engine.loadFiles(e.dataTransfer.files)
  }
})

// Opening Full View sections via PL, ML, CONFIG, or top-right ▼ button
function openFullViewTab(workspaceTab: "pl" | "ml" | "vis", showEq = true): void {
  const alreadyOpen = winampWin.api.isFullView()
  const sameTab = tabsWorkspace.value === workspaceTab
  if (alreadyOpen && sameTab) {
    winampWin.api.setFullView(false)
    return
  }
  configDeckVisible = showEq
  configDeckEl.hidden = !showEq
  btnEqToggleLabel.textContent = showEq ? "HIDE EQ" : "SHOW EQ"
  tabsWorkspace.value = workspaceTab
  winampWin.api.setFullView(true)
}

document.querySelector("#toggle-pl button")!.addEventListener("click", () => openFullViewTab("pl", true))
document.querySelector("#toggle-ml button")!.addEventListener("click", () => openFullViewTab("ml", true))
document.querySelector<UiButtonElement>("#btn-top-vis")!.addEventListener("action", () => openFullViewTab("vis", true))

toggleConfig.addEventListener("pressedchange", () => {
  if (!winampWin.api.isFullView()) {
    configDeckVisible = true
    configDeckEl.hidden = false
    btnEqToggleLabel.textContent = "HIDE EQ"
    tabsConfig.value = "eq"
    winampWin.api.setFullView(true)
  } else {
    winampWin.api.setFullView(false)
  }
})

// 10-Band EQ & Color Theme controls
toggleEqPower.addEventListener("pressedchange", (e) => engine.setEqEnabled(e.detail.value))
toggleEqAuto.addEventListener("pressedchange", (e) => {
  engine.eqAuto = e.detail.value
})

const eqSliders = document.querySelectorAll<UiSliderElement>('ui-slider.eq-band-slider[data-eq-index]')
eqSliders.forEach((sl) => {
  sl.addEventListener("valuechange", (e) => {
    const idx = Number(sl.dataset.eqIndex ?? 0)
    const val = typeof e.detail.value === "number" ? e.detail.value : (e.detail.value[0] ?? 0)
    if (!engine.eqEnabled) engine.setEqEnabled(true)
    engine.setEqBand(idx, val)
    updateEqSpline()
  })
})

function applyEqPreset(gains: number[]): void {
  engine.setEqEnabled(true)
  gains.forEach((g, idx) => {
    engine.setEqBand(idx, g)
    const sl = eqSliders[idx]
    if (sl) sl.value = g
  })
  updateEqSpline()
}

document.querySelectorAll<HTMLButtonElement>("[data-eq-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = btn.dataset.eqPreset
    if (p === "flat") applyEqPreset([0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    else if (p === "rock") applyEqPreset([5, 4, 2, -1, -2, 1, 3, 5, 6, 6])
    else if (p === "club") applyEqPreset([6, 5, 3, 1, 0, 1, 3, 4, 4, 3])
  })
})

document.querySelectorAll<HTMLButtonElement>("[data-hue]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const hue = btn.dataset.hue ?? "0deg"
    document.documentElement.style.setProperty("--winamp-hue-rotate", hue)
    if (hue === "0deg") {
      document.documentElement.removeAttribute("data-winamp-themed")
    } else {
      document.documentElement.setAttribute("data-winamp-themed", "true")
    }
  })
})

tabsConfig.addEventListener("valuechange", (e) => {
  if (e.detail.value === "agent") refreshAgentSnapshot()
})

document.querySelector<UiButtonElement>("#btn-win-min")!.addEventListener("action", () => {
  winampWin.api.setMinimized(!winampWin.api.isMinimized())
})
document.querySelector<UiButtonElement>("#btn-win-shade")!.addEventListener("action", () => {
  winampWin.api.toggleShaded()
})
document.querySelector<UiButtonElement>("#btn-win-close")!.addEventListener("action", () => {
  winampWin.api.setShaded(false)
  winampWin.api.setMinimized(false)
  winampWin.api.resetPosition()
})

function restoreExactScreenshotState(): void {
  engine.stop()
  engine.trackIndex = 0
  engine.currentTime = 0.0
  engine.status = "playing"
  engine.liveAudioRunning = false
  engine.setVolume(99)
  engine.setMuted(false)
  engine.setRepeat(true)
  engine.setShuffle(false)
  engine.setEqEnabled(false)
  document.documentElement.style.setProperty("--winamp-hue-rotate", "0deg")
  document.documentElement.removeAttribute("data-winamp-themed")
  timeRemainingMode = false
  analyzerMode = "spectrum"
  lcd.resetSnapshot()
  winampWin.api.setShaded(false)
  winampWin.api.setMinimized(false)
  winampWin.api.resetPosition()
  lastRenderedTrackSnapshot = ""
  syncUiFromEngine()
}

document.querySelectorAll<UiMenuElement>("ui-menu").forEach((menu) => {
  menu.addEventListener("action", (e) => {
    const cmd = e.detail.value
    switch (cmd) {
      case "open-file":
        filePicker.click()
        break
      case "track-0":
      case "track-1":
      case "track-2":
      case "track-3":
      case "track-4":
        engine.selectTrack(Number(cmd.split("-")[1]), true)
        break
      case "reset-snapshot":
        restoreExactScreenshotState()
        break
      case "prev":
        engine.previous()
        break
      case "play":
        void engine.play()
        break
      case "pause":
        engine.pause()
        break
      case "stop":
        engine.stop()
        break
      case "next":
        engine.next()
        break
      case "back-5s":
        engine.seek(engine.currentTime - 5)
        break
      case "fwd-5s":
        engine.seek(engine.currentTime + 5)
        break
      case "view-compact":
        winampWin.api.setFullView(false)
        break
      case "view-full":
        winampWin.api.setDimensions(FULLVIEW_WIDTH, FULLVIEW_HEIGHT)
        break
      case "open-pl":
        openFullViewTab("pl", true)
        break
      case "open-ml":
        openFullViewTab("ml", true)
        break
      case "open-vis":
        openFullViewTab("vis", true)
        break
      case "toggle-shade":
        winampWin.api.toggleShaded()
        break
      case "agent-snapshot":
        configDeckVisible = true
        configDeckEl.hidden = false
        tabsConfig.value = "agent"
        winampWin.api.setFullView(true)
        refreshAgentSnapshot()
        break
      case "about":
        toast("Winamp 5 Modern — Built with Vercel UI SDK (@ui-sdk/web + @ui-sdk/core) Web Components")
        break
    }
  })
})

menuChkRepeat.addEventListener("checkedchange", (e) => engine.setRepeat(e.detail.value))
menuChkShuffle.addEventListener("checkedchange", (e) => engine.setShuffle(e.detail.value))
menuChkEq.addEventListener("checkedchange", (e) => engine.setEqEnabled(e.detail.value))
menuChkRemaining.addEventListener("checkedchange", (e) => {
  timeRemainingMode = e.detail.value
})
menuRadAnalyzer.addEventListener("valuechange", (e) => {
  analyzerMode = e.detail.value as AnalyzerMode
})

document.querySelector("#btn-refresh-snapshot")!.addEventListener("click", refreshAgentSnapshot)
document.querySelector("#btn-agent-demo")!.addEventListener("click", async () => {
  await agent.act({
    steps: [
      { ref: "Shuffle", action: "toggle", args: [] },
      { ref: "Master Volume", action: "setValue", args: [84] },
    ],
  })
  refreshAgentSnapshot()
  toast("Executed agent.act(): toggled Shuffle & set Master Volume to 84")
})

// Classic Winamp Z X C V B R S M + Full View (Cmd/Ctrl+F) Shortcuts via @ui-sdk/web
shortcuts.setScope("winamp", true)
registerShortcut("z", () => engine.previous(), { scope: "winamp", description: "Previous Track" })
registerShortcut("x", () => void engine.play(), { scope: "winamp", description: "Play" })
registerShortcut("c", () => engine.pause(), { scope: "winamp", description: "Pause" })
registerShortcut("v", () => engine.stop(), { scope: "winamp", description: "Stop" })
registerShortcut("b", () => engine.next(), { scope: "winamp", description: "Next Track" })
registerShortcut("r", () => engine.setRepeat(!engine.repeat), { scope: "winamp", description: "Toggle Repeat" })
registerShortcut("s", () => engine.setShuffle(!engine.shuffle), { scope: "winamp", description: "Toggle Shuffle" })
registerShortcut("m", () => engine.setMuted(!engine.muted), { scope: "winamp", description: "Toggle Mute" })
registerShortcut("mod+f", () => winampWin.api.toggleFullView(), {
  scope: "winamp",
  description: "Toggle Full Winamp View",
})

// Keep centered & responsive across desktop/mobile viewport changes
window.addEventListener("resize", () => {
  if (isBare) return
  winampWin.api.syncViewportResize()
})

// ============================================================================
// 60fps Render Loop for LCD Screen + Full View AVS Visualizer
// ============================================================================

let prevFrameTime = performance.now()

function renderAvsVisualizer(now: number, bars18: number[] | null, wave: Uint8Array | null): void {
  if (tabsWorkspace.value !== "vis" || !winampWin.api.isFullView()) return
  const w = visCanvas.width
  const h = visCanvas.height
  visCtx.fillStyle = "rgba(10, 22, 54, 0.32)"
  visCtx.fillRect(0, 0, w, h)

  const t = now * 0.002
  const bars = bars18 ?? [1, 2, 3, 2, 4, 3, 5, 4, 3, 2, 3, 2, 1, 2, 1, 1, 1, 0.5]

  // Glowing radial frequency bars + oscilloscope ribbon
  const barW = (w - 48) / 36
  for (let i = 0; i < 36; i++) {
    const src = bars[Math.floor(i / 2)] ?? 0
    const idlePulse = engine.liveAudioRunning ? 0 : (Math.sin(t * 2 + i * 0.45) * 0.5 + 0.6) * 2.2
    const val = Math.min(6, src + idlePulse)
    const bh = (val / 6) * (h * 0.68)
    const x = 24 + i * barW
    const grad = visCtx.createLinearGradient(0, h - 16 - bh, 0, h - 16)
    grad.addColorStop(0, "#eef6ff")
    grad.addColorStop(0.45, "#74a8ff")
    grad.addColorStop(1, "#2652b8")
    visCtx.fillStyle = grad
    visCtx.fillRect(x + 2, h - 16 - bh, barW - 4, bh)
  }

  // Oscilloscope wave across center
  visCtx.strokeStyle = "#e6f2ff"
  visCtx.lineWidth = 2.4
  visCtx.beginPath()
  const samples = 96
  for (let i = 0; i < samples; i++) {
    const px = 24 + (i / (samples - 1)) * (w - 48)
    const wy = wave
      ? (((wave[Math.floor((i / samples) * wave.length)] ?? 128) - 128) / 128) * 58
      : Math.sin(t * 3 + i * 0.22) * 18 * Math.cos(t + i * 0.07)
    const py = h * 0.38 + wy
    if (i === 0) visCtx.moveTo(px, py)
    else visCtx.lineTo(px, py)
  }
  visCtx.stroke()
}

function animationFrame(now: number): void {
  const dtSec = Math.min(0.1, Math.max(0, (now - prevFrameTime) / 1000))
  prevFrameTime = now

  const timeChanged = engine.tick(now, isScrubbingSeek)
  if (timeChanged && !isScrubbingSeek) {
    seekSlider.value = Math.floor(engine.currentTime)
    const totalSec = engine.tracks.reduce((acc, t) => acc + t.duration, 0)
    totalTimePill.textContent = `${formatDuration(engine.currentTime)} / ${formatDuration(totalSec)}`
  }

  const liveBars = engine.readFrequencyBars18()
  const liveWave = engine.readWaveform()

  const lcdState = {
    status: engine.status,
    currentTime: engine.currentTime,
    track: engine.currentTrack,
    repeat: engine.repeat,
    shuffle: engine.shuffle,
    eqEnabled: engine.eqEnabled,
    timeRemainingMode,
    analyzerMode,
    liveBars18: liveBars,
    waveform: liveWave,
    liveScrolling: engine.liveAudioRunning && engine.status === "playing",
  }

  lcd.stepAnimation(dtSec, lcdState)
  lcd.render(lcdState)
  renderAvsVisualizer(now, liveBars, liveWave)

  requestAnimationFrame(animationFrame)
}

requestAnimationFrame(animationFrame)
