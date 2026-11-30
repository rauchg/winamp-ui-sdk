import { computeGeometry, initialBox, layoutVars } from "./primitives/winamp-geometry"
import { updateChassisGeometry } from "./skin-chassis"

// Inlined after the prerendered markup in index.html. Applies the layout the
// <winamp-window> primitive computes on upgrade, so the first paint already matches it.
const bare = new URLSearchParams(location.search).get("bare") === "1"
const win = document.getElementById("winamp-main")
const svg = document.getElementById("chassis-svg") as SVGSVGElement | null

if (bare) {
  document.body.classList.add("bare-mode")
} else if (win && svg) {
  const box = initialBox(false)
  const geom = computeGeometry(box, false)
  win.setAttribute(
    "style",
    `position:absolute;left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px;${layoutVars(geom)}`,
  )
  if (geom.mobile) win.setAttribute("data-mobile", "")
  updateChassisGeometry(svg, geom.dW, geom.dH, geom.mobile)
}
