import { DEFAULT_EQ_GAINS, DEFAULT_VOLUME, EQ_FREQUENCIES } from "./audio-engine"
import { COMPACT_HEIGHT, COMPACT_WIDTH } from "./primitives/winamp-geometry"
import { ICONS, renderChassisSvg } from "./skin-chassis"

// The app's initial markup. Rendered into index.html at build time and adopted by main.ts.
export function renderApp({ bare = false }: { bare?: boolean } = {}): string {
  return `
  <ui-overlay-host></ui-overlay-host>
  <input id="winamp-file-picker" type="file" accept="audio/*" multiple hidden />

  <main class="desktop-stage">
    <winamp-window id="winamp-main" title="Winamp 5 Modern" ${bare ? "bare" : ""}>
      <!-- 8 @ui-sdk/core createResize handles (zero snap, smooth center-glide on release) -->
      <winamp-resize-handle handle="n"></winamp-resize-handle>
      <winamp-resize-handle handle="s"></winamp-resize-handle>
      <winamp-resize-handle handle="w"></winamp-resize-handle>
      <winamp-resize-handle handle="e"></winamp-resize-handle>
      <winamp-resize-handle handle="nw"></winamp-resize-handle>
      <winamp-resize-handle handle="ne"></winamp-resize-handle>
      <winamp-resize-handle handle="sw"></winamp-resize-handle>
      <winamp-resize-handle handle="se"></winamp-resize-handle>

      <div class="winamp-deck-scaler">
        <div class="winamp-shadow-plate" aria-hidden="true"></div>
        ${renderChassisSvg()}

        <!-- Draggable Titlebar (@ui-sdk/core createResize "move" handle) + Window Controls -->
        <winamp-titlebar id="winamp-titlebar">
          <ui-button id="btn-win-min">
            <button type="button" class="winamp-win-btn winamp-win-btn--min" aria-label="Minimize Winamp">${ICONS.winMin}</button>
          </ui-button>
          <ui-button id="btn-win-shade">
            <button type="button" class="winamp-win-btn winamp-win-btn--shade" aria-label="Toggle Windowshade">${ICONS.winShade}</button>
          </ui-button>
          <ui-button id="btn-win-close">
            <button type="button" class="winamp-win-btn winamp-win-btn--close" aria-label="Reset Winamp Window">${ICONS.winClose}</button>
          </ui-button>
        </winamp-titlebar>

        <!-- Menubar: File | Play | Options | View | Help (<ui-menubar> + <ui-menu>) -->
        <ui-menubar id="winamp-menubar" class="winamp-menubar" aria-label="Winamp Menu Bar">
          <ui-menu id="menu-file">
            <ui-menu-trigger>
              <button type="button" class="winamp-menu-trigger-btn winamp-menu-trigger--file"><span class="mnemonic">F</span>ile</button>
            </ui-menu-trigger>
            <ui-menu-content side-offset="4" align="start">
              <ui-menu-item value="open-file" data-agent-confirm="Open the local audio file picker?">Play File… <span class="menu-kbd">L</span></ui-menu-item>
              <ui-menu-separator></ui-menu-separator>
              <ui-menu-item value="track-0">1. The Magic Primitive (Suno v6)</ui-menu-item>
              <ui-menu-item value="track-1">2. Light DOM Fever (Suno v6)</ui-menu-item>
              <ui-menu-item value="track-2">3. Copy Paste Philosophy — shadcn (Suno v6)</ui-menu-item>
              <ui-menu-item value="track-3">4. Snapshot, Query, Act — WebMCP (Suno v6)</ui-menu-item>
              <ui-menu-item value="track-4">5. Whippin' the Llama's DOM (Suno v6)</ui-menu-item>
              <ui-menu-separator></ui-menu-separator>
              <ui-menu-item value="reset-snapshot">Reset Player State</ui-menu-item>
            </ui-menu-content>
          </ui-menu>

          <ui-menu id="menu-play">
            <ui-menu-trigger>
              <button type="button" class="winamp-menu-trigger-btn winamp-menu-trigger--play"><span class="mnemonic">P</span>lay</button>
            </ui-menu-trigger>
            <ui-menu-content side-offset="4" align="start">
              <ui-menu-item value="prev">Previous <span class="menu-kbd">Z</span></ui-menu-item>
              <ui-menu-item value="play">Play <span class="menu-kbd">X</span></ui-menu-item>
              <ui-menu-item value="pause">Pause <span class="menu-kbd">C</span></ui-menu-item>
              <ui-menu-item value="stop">Stop <span class="menu-kbd">V</span></ui-menu-item>
              <ui-menu-item value="next">Next <span class="menu-kbd">B</span></ui-menu-item>
              <ui-menu-separator></ui-menu-separator>
              <ui-menu-item value="back-5s">Back 5 Seconds <span class="menu-kbd">←</span></ui-menu-item>
              <ui-menu-item value="fwd-5s">Forward 5 Seconds <span class="menu-kbd">→</span></ui-menu-item>
            </ui-menu-content>
          </ui-menu>

          <ui-menu id="menu-options">
            <ui-menu-trigger>
              <button type="button" class="winamp-menu-trigger-btn winamp-menu-trigger--options"><span class="mnemonic">O</span>ptions</button>
            </ui-menu-trigger>
            <ui-menu-content side-offset="4" align="start">
              <ui-menu-checkbox-item id="menu-chk-repeat" value="repeat" default-checked>
                <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                Repeat <span class="menu-kbd">R</span>
              </ui-menu-checkbox-item>
              <ui-menu-checkbox-item id="menu-chk-shuffle" value="shuffle">
                <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                Shuffle <span class="menu-kbd">S</span>
              </ui-menu-checkbox-item>
              <ui-menu-checkbox-item id="menu-chk-eq" value="eq">
                <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                10-Band Equalizer Active
              </ui-menu-checkbox-item>
              <ui-menu-separator></ui-menu-separator>
              <ui-menu-checkbox-item id="menu-chk-remaining" value="remaining">
                <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                Time Remaining Mode
              </ui-menu-checkbox-item>
            </ui-menu-content>
          </ui-menu>

          <ui-menu id="menu-view">
            <ui-menu-trigger>
              <button type="button" class="winamp-menu-trigger-btn winamp-menu-trigger--view"><span class="mnemonic">V</span>iew</button>
            </ui-menu-trigger>
            <ui-menu-content side-offset="4" align="start">
              <ui-menu-item value="view-compact">Compact Player (${COMPACT_WIDTH}×${COMPACT_HEIGHT})</ui-menu-item>
              <ui-menu-item value="view-full">Full Winamp View (EQ + Playlist + ML) <span class="menu-kbd">⌘F</span></ui-menu-item>
              <ui-menu-separator></ui-menu-separator>
              <ui-menu-item value="open-pl">Playlist Editor (PL)</ui-menu-item>
              <ui-menu-item value="open-ml">Media Library (ML)</ui-menu-item>
              <ui-menu-item value="open-vis">AVS / Beat Visualizer</ui-menu-item>
              <ui-menu-item value="toggle-shade">Windowshade Mode</ui-menu-item>
              <ui-menu-separator></ui-menu-separator>
              <ui-menu-radio-group id="menu-rad-analyzer" name="analyzer" default-value="spectrum">
                <ui-menu-radio-item value="spectrum">
                  <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                  LCD Spectrum Analyzer
                </ui-menu-radio-item>
                <ui-menu-radio-item value="oscilloscope">
                  <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                  LCD Oscilloscope
                </ui-menu-radio-item>
                <ui-menu-radio-item value="off">
                  <ui-menu-item-indicator keep-mounted></ui-menu-item-indicator>
                  LCD Analyzer Off
                </ui-menu-radio-item>
              </ui-menu-radio-group>
            </ui-menu-content>
          </ui-menu>

          <ui-menu id="menu-help">
            <ui-menu-trigger>
              <button type="button" class="winamp-menu-trigger-btn winamp-menu-trigger--help"><span class="mnemonic">H</span>elp</button>
            </ui-menu-trigger>
            <ui-menu-content side-offset="4" align="start">
              <ui-menu-item value="about">About Winamp 5 × Vercel UI SDK</ui-menu-item>
              <ui-menu-item value="agent-snapshot">Open @ui-sdk/web Agent Inspector</ui-menu-item>
            </ui-menu-content>
          </ui-menu>
        </ui-menubar>

        <!-- Blue Dot-Matrix LCD Display (<winamp-lcd>) -->
        <winamp-lcd id="winamp-lcd"></winamp-lcd>

        <!-- Top-Right Visualization / Full View Toggle Pill (<ui-button>, Nullsoft videoavs.open!) -->
        <ui-button id="btn-top-vis">
          <button type="button" class="metal-pill-btn btn-top-dropdown" aria-label="Toggle Full Winamp View and Visualizer">
            ${ICONS.dropdownTri}
          </button>
        </ui-button>

        <!-- Repeat & Shuffle Toggles (<ui-toggle>) -->
        <ui-toggle id="toggle-repeat" default-pressed>
          <button type="button" class="metal-pill-btn btn-repeat" aria-label="Repeat" aria-pressed="true" data-pressed>
            ${ICONS.repeatLoop}
          </button>
        </ui-toggle>

        <ui-toggle id="toggle-shuffle">
          <button type="button" class="metal-pill-btn btn-shuffle" aria-label="Shuffle">
            ${ICONS.shuffle123}
          </button>
        </ui-toggle>

        <!-- Seek Bar (<ui-slider>) — min=0 max=122 default-value=0 -->
        <ui-slider
          id="slider-seek"
          class="winamp-seek-slider"
          min="0"
          max="122"
          step="1"
          default-value="0"
          aria-label="Track Seek"
        >
          <ui-slider-control>
            <ui-slider-track>
              <ui-slider-indicator></ui-slider-indicator>
              <ui-slider-thumb aria-label="Track Seek Position"></ui-slider-thumb>
            </ui-slider-track>
          </ui-slider-control>
        </ui-slider>

        <!-- Capsule Buttons: Eject (<ui-button>) + PL / ML (<ui-toggle-group multiple>) -->
        <ui-button id="btn-eject" data-agent-confirm="Open the local audio file picker?">
          <button type="button" class="metal-pill-btn btn-eject" aria-label="Eject / Open Audio File">
            ${ICONS.eject}
          </button>
        </ui-button>

        <ui-toggle-group id="group-drawers" multiple default-value="pl" aria-label="Winamp Windows">
          <ui-toggle id="toggle-pl" value="pl" default-pressed>
            <button type="button" class="metal-pill-btn btn-pl" aria-label="Playlist Editor" aria-pressed="true" data-pressed>PL</button>
          </ui-toggle>
          <ui-toggle id="toggle-ml" value="ml">
            <button type="button" class="metal-pill-btn btn-ml" aria-label="Media Library">ML</button>
          </ui-toggle>
        </ui-toggle-group>

        <!-- 5 Circular Transport Controls (<ui-toolbar> with roving keyboard focus) -->
        <ui-toolbar class="winamp-transport" loop aria-label="Playback Transport">
          <ui-toolbar-group aria-label="Transport Buttons">
            <ui-toolbar-button id="btn-prev">
              <button type="button" class="metal-round-btn btn-prev" aria-label="Previous Track">${ICONS.prev}</button>
            </ui-toolbar-button>
            <ui-toolbar-button id="btn-play">
              <button type="button" class="metal-round-btn btn-play" aria-label="Play">${ICONS.playBlue}</button>
            </ui-toolbar-button>
            <ui-toolbar-button id="btn-pause">
              <button type="button" class="metal-round-btn btn-pause" aria-label="Pause">${ICONS.pause}</button>
            </ui-toolbar-button>
            <ui-toolbar-button id="btn-stop">
              <button type="button" class="metal-round-btn btn-stop" aria-label="Stop">${ICONS.stop}</button>
            </ui-toolbar-button>
            <ui-toolbar-button id="btn-next">
              <button type="button" class="metal-round-btn btn-next" aria-label="Next Track">${ICONS.next}</button>
            </ui-toolbar-button>
          </ui-toolbar-group>
        </ui-toolbar>

        <!-- Mute Speaker Button (<ui-toggle>) -->
        <ui-toggle id="toggle-mute">
          <button type="button" id="btn-mute-inner" class="metal-round-btn btn-mute" aria-label="Mute Volume">
            ${ICONS.speakerOn}
          </button>
        </ui-toggle>

        <!-- Volume Slider (<ui-slider>) — min=0 max=100 default-value=99 -->
        <ui-slider
          id="slider-volume"
          class="winamp-volume-slider"
          min="0"
          max="100"
          step="1"
          default-value="${DEFAULT_VOLUME}"
          aria-label="Master Volume"
        >
          <ui-slider-control>
            <ui-slider-track>
              <ui-slider-indicator></ui-slider-indicator>
              <ui-slider-thumb aria-label="Master Volume"></ui-slider-thumb>
            </ui-slider-track>
          </ui-slider-control>
        </ui-slider>

        <!-- CONFIG Bottom Tab (<ui-toggle>) -->
        <ui-toggle id="toggle-config">
          <button type="button" class="metal-pill-btn btn-config" aria-label="Toggle Equalizer and Full View">
            ${ICONS.configTri}
          </button>
        </ui-toggle>

        <!-- ================================================================
             INTEGRATED AUTHENTIC WINAMP 5 MODERN FULL VIEW BAY
             Revealed automatically as you drag-resize taller or click PL / ML / CONFIG
             ================================================================ -->
        <section id="winamp-fullview-bay" class="winamp-fullview-bay" aria-label="Winamp 5 Modern Full View">
          <!-- 1. Winamp 5 Modern Brushed-Silver Config / Equalizer Drawer (configdrawer.xml) -->
          <div id="wa-config-deck" class="wa-config-deck">
            <ui-tabs id="tabs-config" default-value="eq">
              <div class="wa-tabs-header">
                <ui-tabs-list class="wa-tab-list" aria-label="Winamp Config Tabs">
                  <ui-tabs-tab value="eq"><button type="button" class="wa-tab-btn">Equalizer</button></ui-tabs-tab>
                  <ui-tabs-tab value="themes"><button type="button" class="wa-tab-btn">Color Themes</button></ui-tabs-tab>
                  <ui-tabs-tab value="agent"><button type="button" class="wa-tab-btn">UI SDK Agent</button></ui-tabs-tab>
                </ui-tabs-list>
                <div style="display:flex;gap:8px;align-items:center;">
                  <button type="button" class="wa-mini-pill" data-eq-preset="flat">Flat</button>
                  <button type="button" class="wa-mini-pill" data-eq-preset="rock">Rock</button>
                  <button type="button" class="wa-mini-pill" data-eq-preset="club">Club</button>
                </div>
              </div>

              <!-- Equalizer Tab Panel -->
              <ui-tabs-panel value="eq">
                <div class="wa-eq-layout">
                  <div class="wa-eq-left">
                    <div style="display:flex;gap:8px;">
                      <ui-toggle id="toggle-eq-power">
                        <button type="button" class="wa-mini-pill"><span class="wa-mini-led"></span>ON</button>
                      </ui-toggle>
                      <ui-toggle id="toggle-eq-auto">
                        <button type="button" class="wa-mini-pill"><span class="wa-mini-led"></span>AUTO</button>
                      </ui-toggle>
                    </div>
                    <div class="wa-eq-spline-box">
                      <svg id="eq-spline-svg" viewBox="0 0 160 68" width="100%" height="100%" preserveAspectRatio="none">
                        <line x1="0" y1="34" x2="160" y2="34" stroke="rgba(165,198,255,0.3)" stroke-dasharray="3 3" />
                        <path id="eq-spline-fill" d="" fill="rgba(110,164,255,0.24)" />
                        <path id="eq-spline-path" d="" fill="none" stroke="#b8d4ff" stroke-width="2.4" />
                      </svg>
                    </div>
                  </div>

                  <div class="wa-eq-faders">
                    <div class="wa-eq-band wa-eq-band--preamp">
                      <ui-slider
                        id="slider-preamp"
                        class="eq-band-slider"
                        orientation="vertical"
                        min="-12"
                        max="12"
                        step="1"
                        default-value="0"
                        aria-label="EQ Preamp"
                      >
                        <ui-slider-control>
                          <ui-slider-track>
                            <ui-slider-indicator></ui-slider-indicator>
                            <ui-slider-thumb aria-label="EQ Preamp Gain"></ui-slider-thumb>
                          </ui-slider-track>
                        </ui-slider-control>
                      </ui-slider>
                      <span class="eq-freq-label">PRE</span>
                    </div>
                    ${EQ_FREQUENCIES.map(
                      (freq, i) => `
                      <div class="wa-eq-band">
                        <ui-slider
                          class="eq-band-slider"
                          data-eq-index="${i}"
                          orientation="vertical"
                          min="-12"
                          max="12"
                          step="1"
                          default-value="${DEFAULT_EQ_GAINS[i] ?? 0}"
                          aria-label="${freq >= 1000 ? `${freq / 1000}kHz` : `${freq}Hz`} EQ Band"
                        >
                          <ui-slider-control>
                            <ui-slider-track>
                              <ui-slider-indicator></ui-slider-indicator>
                              <ui-slider-thumb aria-label="${freq}Hz Gain"></ui-slider-thumb>
                            </ui-slider-track>
                          </ui-slider-control>
                        </ui-slider>
                        <span class="eq-freq-label">${freq >= 1000 ? `${freq / 1000}K` : freq}</span>
                      </div>`,
                    ).join("")}
                  </div>
                </div>
              </ui-tabs-panel>

              <!-- Color Themes Tab Panel (color-presets.xml) -->
              <ui-tabs-panel value="themes" hidden>
                <div class="wa-theme-swatches">
                  <button type="button" class="wa-mini-pill" data-hue="0deg">Default Cobalt</button>
                  <button type="button" class="wa-mini-pill" data-hue="265deg">Classic Nullsoft Green</button>
                  <button type="button" class="wa-mini-pill" data-hue="165deg">Winamp Fire Gold</button>
                  <button type="button" class="wa-mini-pill" data-hue="45deg">Cyber Violet</button>
                  <button type="button" class="wa-mini-pill" data-hue="125deg">Crimson Ruby</button>
                </div>
              </ui-tabs-panel>

              <!-- UI SDK Agent Bridge Tab Panel -->
              <ui-tabs-panel value="agent" hidden>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:14.5px;font-weight:700;color:#253047;">
                    Live <code>@ui-sdk/web/agent</code> WebMCP Bridge
                  </span>
                  <div style="display:flex;gap:8px;">
                    <button type="button" id="btn-refresh-snapshot" class="wa-mini-pill">Refresh Snapshot</button>
                    <button type="button" id="btn-agent-demo" class="wa-mini-pill">Run agent.act() Demo</button>
                  </div>
                </div>
                <pre id="agent-snapshot-output" class="agent-snapshot-pre"></pre>
              </ui-tabs-panel>
            </ui-tabs>
          </div>

          <!-- 2. Winamp 5 Modern Lower Workspace: Playlist Editor (PL) | Media Library (ML) | AVS Visualizer -->
          <div class="wa-workspace">
            <ui-tabs id="tabs-workspace" default-value="pl">
              <div class="wa-tabs-header" style="margin-bottom:2px;">
                <ui-tabs-list class="wa-tab-list" aria-label="Winamp Workspace Views">
                  <ui-tabs-tab value="pl"><button type="button" class="wa-tab-btn">Playlist (PL)</button></ui-tabs-tab>
                  <ui-tabs-tab value="ml"><button type="button" class="wa-tab-btn">Media Library (ML)</button></ui-tabs-tab>
                  <ui-tabs-tab value="lyrics"><button type="button" class="wa-tab-btn">Suno Lyrics</button></ui-tabs-tab>
                  <ui-tabs-tab value="vis"><button type="button" class="wa-tab-btn">AVS Visualizer</button></ui-tabs-tab>
                </ui-tabs-list>
                <input id="wa-search-input" class="wa-search-input" type="search" placeholder="Search tracks, artists…" aria-label="Search Media Library" />
              </div>

              <!-- Authentic Winamp 5 Cobalt LCD Playlist Editor (pledit-normal.xml) -->
              <ui-tabs-panel value="pl">
                <div class="wa-lcd-pane">
                  <div id="playlist-rows" class="wa-pl-scroll"></div>
                </div>
              </ui-tabs-panel>

              <!-- 3-Pane Authentic Winamp 5 Media Library (ml-normal.xml) -->
              <ui-tabs-panel value="ml" hidden>
                <div class="wa-ml-grid">
                  <aside class="wa-ml-tree" id="ml-tree-pane" aria-label="Media Library Categories"></aside>
                  <div class="wa-ml-right">
                    <div class="wa-ml-filters">
                      <div class="wa-ml-filter-col" id="ml-artists-col"></div>
                      <div class="wa-ml-filter-col" id="ml-albums-col"></div>
                    </div>
                    <div class="wa-track-scroll">
                      <table class="wa-track-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Title</th>
                            <th>Artist</th>
                            <th>Album</th>
                            <th>Time</th>
                            <th>KBPS</th>
                          </tr>
                        </thead>
                        <tbody id="ml-tracks-tbody"></tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </ui-tabs-panel>

              <!-- Suno v6 Song Lyrics & Track Link Panel -->
              <ui-tabs-panel value="lyrics" hidden>
                <div class="wa-lcd-pane">
                  <div id="wa-lyrics-pane" class="wa-pl-scroll" style="padding:12px 18px;white-space:pre-wrap;font-family:var(--winamp-font-mono);font-size:15px;line-height:1.5;user-select:text;"></div>
                </div>
              </ui-tabs-panel>

              <!-- Live 60fps Beat-Reactive AVS / Oscilloscope Visualizer -->
              <ui-tabs-panel value="vis" hidden>
                <div class="wa-lcd-pane">
                  <canvas id="wa-vis-canvas" class="wa-vis-canvas" width="880" height="240"></canvas>
                </div>
              </ui-tabs-panel>
            </ui-tabs>

            <!-- Authentic Winamp 5 Modern Bottom Metallic Bar (+ADD, -REM, SEL, EQ, COMPACT, Total Time) -->
            <div class="wa-bottom-bar">
              <div class="wa-bottom-btns">
                <button type="button" id="pl-btn-add" class="wa-mini-pill" data-agent-confirm="Open the local audio file picker?">+ ADD</button>
                <button type="button" id="pl-btn-rem" class="wa-mini-pill">− REM</button>
                <button type="button" id="pl-btn-sel" class="wa-mini-pill">SEL ALL</button>
                <button type="button" id="pl-btn-eq-toggle" class="wa-mini-pill">HIDE EQ</button>
                <button type="button" id="pl-btn-compact" class="wa-mini-pill">▲ COMPACT</button>
              </div>
              <div id="wa-total-time" class="wa-lcd-time-pill">0:00 / 10:39</div>
            </div>
          </div>
        </section>
      </div>
    </winamp-window>
  </main>
`
}
