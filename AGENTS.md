# AGENTS.md

## Vercel UI SDK (`@ui-sdk/web` + `@ui-sdk/core`)

- Before using or extending UI SDK components, read `node_modules/@ui-sdk/web/docs/llms.txt`.
- When authoring custom primitives (`definePrimitive` + `createParts`), inspect `node_modules/@ui-sdk/web/docs/core.md` and `node_modules/@ui-sdk/web/docs/rendering.md`.
- Keep `live()` custom CSS properties (`--live-*`) separate from `attrs()` custom CSS properties (`--base-*`) so channel cleanup on drag end never strips base layout variables.

## Commands

- `pnpm run dev` — Run `esbuild` local dev server with live watch (`public/`). The page renders on the client.
- `pnpm run typecheck` — Run strict TypeScript check (`tsc --noEmit`).
- `pnpm run build` — `scripts/build.mjs`: bundle `public/main.js` and write `public/index.html` from `src/index.html` with the CSS inlined and the app prerendered.

## Prerendered HTML

- The initial markup lives in `src/app-template.ts`. The build renders it into `index.html`, and `main.ts` adopts it instead of re-rendering. Keep it free of DOM access so it runs in Node.
- The first paint has to match the upgraded page, or it shifts. `src/boot-layout.ts` applies the `<winamp-window>` layout inline, from `src/primitives/winamp-geometry.ts`. Write initial component state into the markup (`data-pressed` on a `default-pressed` toggle), and hide anything ui-sdk positions on upgrade with `:not(:defined)` rules in `styles.css`.
- `main.ts` imports `./agent` first: prerendered components upgrade as soon as their modules load, and the agent bridge must exist before that.
