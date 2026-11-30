// Writes public/index.html from src/index.html.
//   node scripts/build.mjs        production: bundle main.js, inline the CSS, prerender the app
//   node scripts/build.mjs --dev  dev shell: linked CSS, empty #app rendered on the client
import { readFile, writeFile } from "node:fs/promises"
import { build } from "esbuild"

const dev = process.argv.includes("--dev")
const shell = await readFile("src/index.html", "utf8")
const STYLESHEET = '<link rel="stylesheet" href="/styles.css" />'
const SCRIPT = '<script type="module" src="/main.js"></script>'
const APP = '<div id="app"></div>'
for (const tag of [STYLESHEET, SCRIPT, APP]) {
  if (!shell.includes(tag)) throw new Error(`src/index.html must contain ${tag}`)
}

// The prerendered player paints from HTML alone, so main.js downloads right away but
// runs only after that first paint instead of holding it back. A hidden tab never
// paints, and an old browser can't report it; both boot at once.
const LOADER = `<link rel="modulepreload" href="/main.js" />
    <script type="module">
      const boot = () => import("/main.js")
      if (document.visibilityState === "hidden" || !PerformanceObserver.supportedEntryTypes?.includes("paint")) boot()
      else new PerformanceObserver((list, observer) => {
        if (!list.getEntriesByName("first-contentful-paint").length) return
        observer.disconnect()
        boot()
      }).observe({ type: "paint", buffered: true })
    </script>`

if (dev) {
  await writeFile("public/index.html", shell)
} else {
  const browser = { bundle: true, minify: true, target: "es2022" }
  const [, css, layout, template] = await Promise.all([
    build({ ...browser, entryPoints: ["src/main.ts"], format: "esm", outfile: "public/main.js" }),
    build({ ...browser, entryPoints: ["src/styles.css"], write: false }),
    build({ ...browser, entryPoints: ["src/boot-layout.ts"], format: "iife", write: false }),
    build({ entryPoints: ["src/app-template.ts"], bundle: true, platform: "node", format: "esm", write: false }),
  ])
  const { renderApp } = await import(`data:text/javascript;base64,${Buffer.from(template.outputFiles[0].text).toString("base64")}`)
  const html = shell
    .replace(STYLESHEET, () => `<style>${css.outputFiles[0].text.trim()}</style>`)
    .replace(SCRIPT, () => LOADER)
    .replace(APP, () => `<div id="app">${renderApp()}</div>\n    <script>${layout.outputFiles[0].text.trim()}</script>`)
  await writeFile("public/index.html", html)
}
