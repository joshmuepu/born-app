import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  screen,
  dialog,
  nativeTheme,
  powerMonitor,
  session,
  shell
} from 'electron'
import { basename, join } from 'path'
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'fs'
import { log } from './logger'
import { CrashGuard } from './crashGuard'
import { appPageTest, guardWebContents, isSafeExternalUrl, ALLOWED_PERMISSIONS } from './windowGuard'
import { getDb, closeDb, getDbRecoveryInfo } from './db'
import { getLibraryDb, closeLibraryDb, getLibraryDbRecoveryInfo, libraryVerseText } from './libraryDb'
import { trimSavedBibleNotes } from './savedBibleText'
import {
  getBibleTranslations,
  lookupPassage,
  searchBible,
  getAdjacentVerse,
  NO_PRACTICAL_LIMIT as BIBLE_SEARCH_LIMIT,
  type BibleSearchMode,
  type BibleSearchRange
} from './bible'
import {
  searchSongs,
  getSong,
  importSongs,
  deleteSong,
  updateSongKey,
  parsePastedText,
  commitReviewedSong,
  onlineSongSearch,
  onlineSongPreview,
  onlineSongImport
} from './songs'
import { matchQueueSongs, commitSongImportDecisions } from './queueSongImport'
import type { SongToMatch, SongGroupToAdd } from '../shared/songMatch'
import type { ParsedSong } from '../shared/song'
import { startIndexer, stopIndexer, getIndexerStatus } from './indexer'
import {
  startWebRemote,
  updateWebRemoteState,
  isWebRemoteAvailable,
  getWebRemoteTranslation,
  buildRemoteConnectionInfo,
  getConnectedPhoneCount,
  getPhoneConnections,
  probeAddresses,
  setPhoneViaListener,
  REMOTE_PORT
} from './webRemote'
import {
  buildDiagnosticHints,
  chooseDefault,
  listNetworks,
  readInterfaces,
  windowsFirewallCommands,
  type RemoteNetwork
} from './networks'
import { getNetworkMeta } from './networkMeta'
import { startMdns, stopMdns, refreshMdns, getMdnsHostname } from './mdns'
import { BIBLE_BOOKS, bookByNum } from '../shared/bibleBooks'
import { isReloadChord } from '../shared/reloadChord'
import { readJsonReporting, writeFileAtomic } from './corruptFile'
import { isOpenableFromRemote, safeServiceFileName, freeServiceName } from './remoteServicePath'
import { withLiveScreen } from './remoteOnScreen'
import { dataFolderIsWritable } from './dataFolder'
import { cleanSourceText } from '../shared/sourceText'
import { highlightToHtml } from '../shared/searchHighlight'
import { MAX_REMOTE_RESULTS } from '../shared/searchLimits'
import { quoteToItem, type Quote } from '../shared/queueItem'
import { hitBody, hitParagraphs } from '../shared/sermonHit'
import {
  buildSearchSQL,
  buildPhraseQuery,
  buildTokenQuery,
  buildAnyWordQuery,
  rowToQuote,
  stableParagraphRef,
  NO_PRACTICAL_LIMIT as SERMON_SEARCH_LIMIT,
  type SearchFilters,
  type QuoteRow
} from './search'
import {
  pickProjectionDisplay,
  pickStageDisplay,
  describeDisplay,
  fingerprintAndOrdinal,
  findNamedEntry,
  nameForDisplay,
  projectionPlacementAfterChange,
  projectionOpensWindowed,
  cornerWindowBounds,
  type DisplayLike,
  type NamedDisplay
} from './displays'
import {
  checkForUpdate,
  getCachedUpdate,
  openReleasePage,
  downloadUpdate,
  runInstaller,
  applyUpdate,
  downloadedInstallerPath
} from './updateCheck'
import {
  getLocalDateGroups,
  getLocalDateTree,
  getLocalDurationGroups,
  getLocalLocationTree,
  getOnThisDay,
  loadBundledSeries,
  bundledSeriesUnreadable
} from './browseLocal'
import { getSettings, updateSettings, type AppSettings, getSettingsRecoveryInfo, onSettingsSaveFailed, clampFontSize } from './settings'
import { alertPayload, textInput } from './ipcInput'
import { songImportPickers } from './importPickers'
import { fitOperatorWindow } from './windowFit'
import { keepOperatorZoomFitted } from './operatorZoom'
import { getManualManifest, readManualPage, readManualImage } from './manual'
import {
  serverSearch,
  fetchAutocompleteSuggestions,
  fetchHitsCountPreview,
  fetchAllSeries,
  fetchAllStates,
  fetchAllCities,
  fetchAllDateGroups,
  fetchAllDurationGroups,
  fetchSermonContent,
  fetchSubtitles,
  fetchLanguages
} from './tableApi'

/**
 * Dev-only escape hatch: if set, use a separate userData directory instead of
 * the real one. Lets a second local checkout of BORN (e.g. a QA/test
 * worktree, running alongside a real install or another dev checkout) run
 * fully independently — separate settings/queue/single-instance-lock —
 * without the two colliding. Must run before requestSingleInstanceLock()
 * below, since Electron's lock is keyed off the userData path. Never set for
 * a real install; inert unless something explicitly exports it.
 */
if (process.env.BORN_USER_DATA_DIR) {
  app.setPath('userData', process.env.BORN_USER_DATA_DIR)
}

/**
 * Single-instance lock — must run before anything else touches `app`. Without
 * this, launching BORN a second time (or a first instance left running with
 * its windows closed, forgotten about) starts a fully separate process. Both
 * copies work fine for local search/project, but only one can ever bind the
 * web remote's port — the second's remote silently fails, and nothing in the
 * UI says so (see RemotePanel.tsx). A real outage traced to exactly this: the
 * operator had no way to know a stale background copy was still holding the
 * port, and rebooting the computer was the only thing that occurred to them.
 * This closes the whole class of bug: a second launch attempt just quits
 * itself and brings the existing window forward instead.
 */
// If the data folder can't be written to (read-only, full, a bad drive), Chromium can't take the lock either and the
// app used to just vanish with no window and no message — look first and say what is wrong.
const dataFolderOk = dataFolderIsWritable(app.getPath('userData'))
if (!dataFolderOk) {
  log.error(`data folder is not writable: ${app.getPath('userData')}`)
  dialog.showErrorBox(
    "BORN can't save its data",
    `BORN can't write to its data folder:\n\n${app.getPath('userData')}\n\n` +
      'Check that the folder is not read-only and the disk is not full, then open BORN again.'
  )
  app.exit(1)
}

const gotSingleInstanceLock = dataFolderOk && app.requestSingleInstanceLock()
if (!gotSingleInstanceLock && dataFolderOk) {
  app.quit()
}

let mainWindow: BrowserWindow | null = null
/** set when the app is quitting on purpose: the operator window's close does not ask then */
let quitting = false
/** set by the app's own Quit buttons (after an update), by a quit sent by signal and by the computer ending the session: the quit is not asked about */
let quitWithoutAsking = false
let projectionWindow: BrowserWindow | null = null
let stageWindow: BrowserWindow | null = null

const isDev = process.env.NODE_ENV === 'development'

// ── Projection state (replayed to the projection window when it (re)connects) ──

/** One slide on the projector: quote text, a Bible verse, or a song section. */
export interface SlidePayload {
  kind: 'quote' | 'bible' | 'song'
  text: string
  label?: string
  reference?: string
  marker?: string
}

interface ProjectionState {
  slide: SlidePayload | null
  blank: boolean
  fontSize: number
}
let projectionState: ProjectionState = {
  slide: null,
  blank: false,
  fontSize: getSettingsSafe().fontSize
}

interface StageState {
  current: SlidePayload | null
  next: SlidePayload | null
}
let stageState: StageState = { current: null, next: null }

function getSettingsSafe(): AppSettings {
  try {
    return getSettings()
  } catch {
    return {
      namedDisplays: [],
      projectionDisplayName: null,
      stageDisplayName: null,
      fontSize: 4.5,
      recentServices: [],
      theme: 'dark',
      recentSongIds: [],
      recentQuotes: [],
      recentBibleRefs: [],
      recentKeys: [],
      remoteLastPhoneNetwork: null
    }
  }
}

/** The control window's background, matched to the saved theme so a cold start
 *  paints the right colour before the renderer's CSS loads. */
function themeBackground(): string {
  return getSettingsSafe().theme === 'light' ? '#ffffff' : '#0d1117'
}

/** the operator window's zoom, fitted to the window (operatorZoom.ts) */
let operatorZoom: { reduced: () => boolean } | null = null
ipcMain.handle('operator:zoom-reduced', () => operatorZoom?.reduced() ?? false)

function sendToMain(channel: string, ...args: unknown[]): void {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, ...args)
}

/** A window whose page stopped (crashed, or was killed) is started again: the page asks for what is live and gets it. A page that keeps stopping
 *  (more than three times a minute) is left alone and `gaveUp` runs, so it cannot loop. Before, a stopped page was only logged: the congregation
 *  screen stayed black while the header still showed it open, and nobody was told. */
const crashGuards = { operator: new CrashGuard(), congregation: new CrashGuard(), stage: new CrashGuard() }
function restartAfterCrash(w: BrowserWindow, reason: string, guard: CrashGuard, onRestart: () => void, gaveUp: () => void): void {
  if (reason === 'clean-exit' || w.isDestroyed()) return
  if (!guard.crashed()) {
    gaveUp()
    return
  }
  setTimeout(() => {
    if (w.isDestroyed()) return
    w.webContents.reload()
    onRestart()
  }, 300)
}
/** Output windows whose page kept stopping and was left off; Open projection / Turn on replaces them. */
let projectionFailed: BrowserWindow | null = null
let stageFailed: BrowserWindow | null = null
/** Dead output windows replaced by a new one: closing them must not clear what is live. */
const replacedOutputs = new WeakSet<BrowserWindow>()
function sendToProjection(channel: string, ...args: unknown[]): void {
  if (projectionWindow && !projectionWindow.isDestroyed()) {
    projectionWindow.webContents.send(channel, ...args)
  }
}
function sendToStage(channel: string, ...args: unknown[]): void {
  if (stageWindow && !stageWindow.isDestroyed()) stageWindow.webContents.send(channel, ...args)
}

// ── Windows ───────────────────────────────────────────────────────────────────

/** Opening or moving an output window must not take the keyboard from the operator window (typing in a search box went nowhere until the operator
 *  clicked back). Whatever had the keyboard keeps it; macOS full screen settles a moment later, so it is given back again then. Only taken back from
 *  our own output windows: if the operator went to another app meanwhile, it is left there. */
function keepOperatorFocus(fn: () => void): void {
  const had = mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused() ? mainWindow : null
  fn()
  if (!had) return
  const back = (): void => {
    const now = BrowserWindow.getFocusedWindow()
    if (!had.isDestroyed() && now && now !== had && (now === projectionWindow || now === stageWindow)) had.focus()
  }
  back()
  setTimeout(back, 250)
  setTimeout(back, 900)
}

/** Ctrl/Cmd+R (and +Shift) reload the window through Electron's default menu and wipe what's on screen mid-service. Swallowed in the packaged
 *  app (preventDefault in before-input-event also stops the menu accelerator); dev builds keep reload. */
function blockReloadChord(win: BrowserWindow): void {
  if (!app.isPackaged) return
  win.webContents.on('before-input-event', (event, input) => {
    if (isReloadChord(input)) event.preventDefault()
  })
}

function createMainWindow(): void {
  log.info('createMainWindow')
  // fitted to the display it opens on: a fixed 1040x640 smallest size ran off a 960x600 display
  const fit = fitOperatorWindow(screen.getPrimaryDisplay().workArea)
  mainWindow = new BrowserWindow({
    width: fit.size.width,
    height: fit.size.height,
    minWidth: fit.min.width,
    minHeight: fit.min.height,
    title: 'BORN — Branham or Nothing',
    backgroundColor: themeBackground(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.webContents.on('did-finish-load', () => {
    log.info('mainWindow did-finish-load')
    broadcastDisplayInfo()
  })

  const mainWin = mainWindow
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    log.error('mainWindow renderer process gone', details)
    // started again; what is on the screens does not change (this process holds it), and the window says so once it is back
    restartAfterCrash(mainWin, details.reason, crashGuards.operator, () => {
      mainWin.webContents.once('did-finish-load', () =>
        setTimeout(() => sendToMain('operator:notice', 'The operator window stopped and was started again. What is on the screens did not change.'), 1500))
    }, () => log.error('mainWindow keeps stopping; left as it is'))
  })

  mainWindow.webContents.on('unresponsive', () => {
    log.warn('mainWindow renderer unresponsive')
  })

  // Esc from the operator window is handled in the renderer (App.tsx) so it can
  // respect focus / typing state; nothing to relay here.

  blockReloadChord(mainWindow)
  operatorZoom = keepOperatorZoomFitted(mainWindow, (reduced) => sendToMain('operator:zoom-reduced', reduced))

  // Closing the operator window takes the screens down (the outputs go with it). While something is on the congregation screen and not hidden,
  // the operator is asked first: one click on the window's close button ended it mid-service.
  mainWindow.on('session-end', sessionEndingWithoutAsking)
  mainWindow.on('close', (e) => {
    if (quitting || !mainWindow || mainWindow.isDestroyed()) return
    if (!projectionIsLive()) return
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['Keep it open', 'Close and take the screens down'],
      defaultId: 0,
      cancelId: 0,
      message: 'Something is on the screen.',
      detail: 'Closing this window takes the congregation screen and the stage monitor down.'
    })
    if (choice === 0) e.preventDefault()
  })

  mainWindow.on('closed', () => {
    log.info('mainWindow closed')
    mainWindow = null
    // The output windows are driven from this one: with it gone they could not be changed or closed (on macOS the Dock icon would not
    // bring the operator window back while they were open; on Windows they have no taskbar button and the app never quit). They go too.
    for (const w of [projectionWindow, stageWindow]) if (w && !w.isDestroyed()) w.close()
  })
}

/** Something is on the congregation screen and it is not hidden. */
function projectionIsLive(): boolean {
  return !!projectionWindow && !projectionWindow.isDestroyed() && !!projectionState.slide && !projectionState.blank
}

/** Esc/B (blank the congregation screen) and ⌘/Ctrl+Shift+W (close the
 *  projector) need to work regardless of which window currently has OS
 *  focus — an operator whose focus landed on the projector or the stage
 *  monitor (clicked it, dragged it to another display, it's just the
 *  frontmost window) still expects these to control the actual congregation
 *  screen, not silently do nothing. Caught here at the native input level,
 *  not via each renderer's own keydown listener, since a renderer only ever
 *  sees input while ITS OWN window has focus — exactly the case this needs
 *  to cover. Attached to every window except the control window, which
 *  already has its own full shortcut set in App.tsx. */
function attachOperatorShortcuts(win: BrowserWindow): void {
  blockReloadChord(win)
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    const mod = input.meta || input.control
    if (input.key === 'Escape') {
      event.preventDefault()
      setProjectionBlank(!projectionState.blank)
    } else if (mod && input.shift && input.key.toLowerCase() === 'w') {
      event.preventDefault()
      // Close whichever output window this fired from — this used to always
      // close projectionWindow regardless of which window the listener was
      // actually attached to, so the shortcut could never close Stage while
      // Stage had focus (e.g. fullscreen and covering everything else).
      win.close()
    } else if (!mod && !input.alt && input.key.toLowerCase() === 'b') {
      event.preventDefault()
      setProjectionBlank(!projectionState.blank)
    }
  })
}

function createProjectionWindow(): void {
  log.info('createProjectionWindow')

  const target = resolveProjectionTarget()
  const area = target.display.workArea ?? target.display.bounds
  log.info(
    `projection target: ${describeDisplay(target.display, screen.getPrimaryDisplay().id)} ` +
      `fallback=${target.isFallback} override=${target.isOverride}`
  )
  if (target.isFallback) log.warn('projection: no external display — using operator screen')
  // With no projector it opens as a normal window in a corner of the operator's screen; full screen there covered the operator window.
  // It goes full screen on a projector as soon as one is connected (repositionProjectionWindow).
  const windowed = projectionOpensWindowed(target)
  projectionOnProjector = !windowed
  projectionDisplaced = windowed
  const place = windowed ? cornerWindowBounds(area) : area

  const onMac = process.platform === 'darwin'
  projectionWindow = new BrowserWindow({
    x: place.x,
    y: place.y,
    width: place.width,
    height: place.height,
    backgroundColor: '#000000',
    title: 'BORN — Congregation screen',
    show: false,
    skipTaskbar: true,
    fullscreen: !onMac && !windowed,
    simpleFullscreen: onMac && !windowed,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  if (onMac && !windowed) projectionWindow.setSimpleFullScreen(true)
  projectionWindow.once('ready-to-show', () => keepOperatorFocus(() => projectionWindow?.showInactive()))

  attachOperatorShortcuts(projectionWindow)

  const projWin = projectionWindow
  projectionWindow.webContents.on('render-process-gone', (_e, details) => {
    log.error('projectionWindow renderer process gone', details)
    // started again with what is live (projection:ready replays it); after too many stops it is left off and the operator window shows the
    // projection as closed, never live over a dead screen, with a notice that offers Open projection
    restartAfterCrash(projWin, details.reason, crashGuards.congregation,
      () => sendToMain('operator:notice', 'The congregation screen stopped and was started again with what is live.'),
      () => {
        projectionFailed = projWin
        sendToMain('projection:failed')
      })
  })

  projectionWindow.webContents.on('did-fail-load', (_e, code, desc) => {
    log.error(`projectionWindow did-fail-load ${code} ${desc}`)
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    projectionWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/projection.html`)
  } else {
    projectionWindow.loadFile(join(__dirname, '../renderer/projection.html'))
  }

  projectionWindow.on('closed', () => {
    log.info('projectionWindow closed')
    if (projectionFailed === projWin) projectionFailed = null
    if (replacedOutputs.has(projWin)) return // a dead window replaced by a new one: what is live stays live
    projectionWindow = null
    projectionState = { slide: null, blank: false, fontSize: projectionState.fontSize }
    // Nothing is being projected any more — the stage monitor falls back to the
    // clock rather than freezing on the last slide.
    stageState = { current: null, next: null }
    sendToStage('stage:update', stageState)
    sendToStage('stage:set-blank', false)
    sendToMain('projection:closed')
  })
}

function createStageWindow(): void {
  log.info('createStageWindow')

  const target = resolveStageTarget()
  const onMac = process.platform === 'darwin'
  log.info(
    `stage target: ${
      target.display
        ? describeDisplay(target.display, screen.getPrimaryDisplay().id)
        : 'windowed (no spare screen)'
    } fallback=${target.isFallback} override=${target.isOverride}`
  )

  if (target.display) {
    const area = target.display.workArea ?? target.display.bounds
    stageWindow = new BrowserWindow({
      x: area.x,
      y: area.y,
      width: area.width,
      height: area.height,
      title: 'BORN — Stage monitor',
      backgroundColor: '#0a0a0a',
      show: false,
      skipTaskbar: true,
      fullscreen: !onMac,
      simpleFullscreen: onMac,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        sandbox: false
      }
    })
    if (onMac) stageWindow.setSimpleFullScreen(true)
    stageWindow.once('ready-to-show', () => keepOperatorFocus(() => stageWindow?.showInactive()))
  } else {
    // No spare screen: a floating monitor that stays above the operator window
    // so it can't get lost behind it during a service.
    stageWindow = new BrowserWindow({
      width: 900,
      height: 600,
      minWidth: 520,
      minHeight: 360,
      title: 'BORN — Stage monitor',
      backgroundColor: '#0a0a0a',
      alwaysOnTop: true,
      skipTaskbar: true,
      show: false, // shown without taking the keyboard (below)
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        sandbox: false
      }
    })
    stageWindow.once('ready-to-show', () => keepOperatorFocus(() => stageWindow?.showInactive()))
  }

  attachOperatorShortcuts(stageWindow)

  const stageWin = stageWindow
  stageWindow.webContents.on('render-process-gone', (_e, details) => {
    log.error('stageWindow renderer process gone', details)
    restartAfterCrash(stageWin, details.reason, crashGuards.stage,
      () => sendToMain('operator:notice', 'The stage monitor stopped and was started again.'),
      () => {
        stageFailed = stageWin
        sendToMain('stage:failed')
      })
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    stageWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/stage.html`)
  } else {
    stageWindow.loadFile(join(__dirname, '../renderer/stage.html'))
  }

  stageWindow.on('closed', () => {
    log.info('stageWindow closed')
    if (stageFailed === stageWin) stageFailed = null
    if (replacedOutputs.has(stageWin)) return
    stageWindow = null
    sendToMain('stage:closed')
  })
}

// ── Display detection ─────────────────────────────────────────────────────────

function toDisplayLike(d: Electron.Display): DisplayLike {
  return { id: d.id, label: d.label, internal: d.internal, bounds: d.bounds, workArea: d.workArea }
}

function resolveProjectionTarget() {
  const displays = screen.getAllDisplays().map(toDisplayLike)
  const primary = screen.getPrimaryDisplay()
  const settings = getSettingsSafe()
  return pickProjectionDisplay(displays, primary.id, settings.projectionDisplayName, settings.namedDisplays)
}

function resolveStageTarget() {
  const displays = screen.getAllDisplays().map(toDisplayLike)
  const primary = screen.getPrimaryDisplay()
  const settings = getSettingsSafe()
  const projectionId = resolveProjectionTarget().display.id
  return pickStageDisplay(
    displays,
    primary.id,
    projectionId,
    settings.stageDisplayName,
    settings.namedDisplays
  )
}

function displayInfoPayload() {
  const primary = screen.getPrimaryDisplay()
  const displays = screen.getAllDisplays()
  const displayLikes = displays.map(toDisplayLike)
  const settings = getSettingsSafe()
  const target = resolveProjectionTarget()
  const stage = resolveStageTarget()
  const connectedNames = new Set(
    displayLikes.map((d) => nameForDisplay(displayLikes, d, settings.namedDisplays)).filter((n): n is string => !!n)
  )
  return {
    displays: displays.map((d) => {
      const dl = toDisplayLike(d)
      const name = nameForDisplay(displayLikes, dl, settings.namedDisplays)
      return {
        id: d.id,
        label: describeDisplay(dl, primary.id, settings.namedDisplays, displayLikes),
        shortLabel: describeDisplay(dl, primary.id, [], [dl]),
        name,
        isPrimary: d.id === primary.id,
        isInternal: !!d.internal
      }
    }),
    // Every operator-named display, connected or not — lets the picker show
    // "Sanctuary Projector — not detected" instead of a name just vanishing.
    namedDisplays: settings.namedDisplays.map((n) => ({
      name: n.name,
      connected: connectedNames.has(n.name)
    })),
    targetId: target.display.id,
    targetName: nameForDisplay(displayLikes, target.display, settings.namedDisplays),
    isFallback: target.isFallback,
    isOverride: target.isOverride,
    missingOverrideName: target.missingOverrideName,
    hasExternal: displays.length > 1,
    // Stage monitor
    stageTargetId: stage.display?.id ?? null,
    stageTargetName: stage.display ? nameForDisplay(displayLikes, stage.display, settings.namedDisplays) : null,
    stageIsWindowed: stage.display === null,
    stageIsOverride: stage.isOverride,
    stageMissingOverrideName: stage.missingOverrideName,
    /** true when the stage would share a screen with the main projection. */
    stageClashesProjection: !!stage.clashesProjection || (stage.display != null && stage.display.id === target.display.id)
  }
}

function broadcastDisplayInfo(): void {
  const payload = displayInfoPayload()
  // Full raw dump — if a connected screen ever fails to show up in the
  // picker, this is the first thing to check: does the OS/Electron even
  // report it here? If not, it's not something this app's code controls.
  log.info(
    `displays: ${payload.displays.length} detected — ` +
      payload.displays.map((d) => `#${d.id} ${d.label}`).join(' | ')
  )
  sendToMain('displays:info', payload)
  sendToProjection('projection:display-info', payload)
}

/** Plain-text dump an operator can paste to whoever handles tech support —
 *  the same raw detection facts as the born.log line above, plus named
 *  displays and what each role currently resolved to, without anyone having
 *  to go find the log file by hand. */
function displayDiagnosticsText(): string {
  const primary = screen.getPrimaryDisplay()
  const displays = screen.getAllDisplays()
  const displayLikes = displays.map(toDisplayLike)
  const settings = getSettingsSafe()
  const target = resolveProjectionTarget()
  const stage = resolveStageTarget()

  const lines: string[] = []
  lines.push(`BORN display diagnostics — ${new Date().toISOString()}`)
  lines.push(`App ${app.getVersion()} · Electron ${process.versions.electron} · ${process.platform}/${process.arch}`)
  lines.push('')
  lines.push(`Displays detected by the OS (${displays.length}):`)
  if (displays.length === 0) lines.push('  (none)')
  for (const d of displays) {
    const dl = toDisplayLike(d)
    const name = nameForDisplay(displayLikes, dl, settings.namedDisplays)
    const tags = [d.id === primary.id ? 'primary' : null, d.internal ? 'internal' : null].filter(Boolean)
    lines.push(
      `  #${d.id} ${name ? `"${name}" — ` : ''}${d.label || '(no label)'} ` +
        `${d.bounds.width}×${d.bounds.height}${tags.length ? ` [${tags.join(', ')}]` : ''}`
    )
  }
  lines.push('')
  lines.push('Named displays:')
  if (settings.namedDisplays.length === 0) lines.push('  (none named yet)')
  for (const n of settings.namedDisplays) {
    const match = displayLikes.find((d) => nameForDisplay(displayLikes, d, settings.namedDisplays) === n.name)
    lines.push(
      match
        ? `  "${n.name}" — connected as #${match.id}`
        : `  "${n.name}" — NOT CONNECTED (expected ${n.fingerprint.label || 'unlabeled'} ` +
          `${n.fingerprint.width}×${n.fingerprint.height}${n.fingerprint.internal ? ', internal' : ''})`
    )
  }
  lines.push('')
  lines.push(
    `Congregation screen: ${target.isFallback ? 'this computer’s own screen (fallback, no external found)' : `#${target.display.id}`}` +
      `${target.missingOverrideName ? ` — "${target.missingOverrideName}" was expected but not detected` : ''}`
  )
  lines.push(
    `Stage monitor: ${stage.display ? `#${stage.display.id}` : 'floating window (no spare screen)'}` +
      `${stage.missingOverrideName ? ` — "${stage.missingOverrideName}" was expected but not detected` : ''}`
  )
  return lines.join('\n')
}

// Toggling fullscreen + setBounds itself emits `display-metrics-changed`, so a
// naive "reposition on every display event" loops forever and the projection
// visibly shakes. Guard: skip when the window is already full-screen on the
// right display, and ignore the events our own move produces.
let repositioning = false
/** Whether the projection is full-screen on a projector (not on the operator's screen as the automatic fallback), and whether it was
 *  made a normal window because its projector was unplugged (see projectionPlacementAfterChange). */
let projectionOnProjector = false
let projectionDisplaced = false

/** Re-place the projection window on the correct display after a hotplug. */
function repositionProjectionWindow(force = false): void {
  keepOperatorFocus(() => repositionProjectionWindowNow(force))
}
function repositionProjectionWindowNow(force: boolean): void {
  if (!projectionWindow || projectionWindow.isDestroyed()) return
  const onMac = process.platform === 'darwin'
  const target = resolveProjectionTarget()
  const area = target.display.workArea ?? target.display.bounds
  const automaticFallback = target.isFallback && !target.isOverride

  if (projectionPlacementAfterChange({ automaticFallback, wasOnProjector: projectionOnProjector, displaced: projectionDisplaced }) === 'windowed') {
    if (!projectionDisplaced) {
      log.warn('projection: its screen was unplugged — now a normal window on the operator screen until a projector is back')
      repositioning = true
      try {
        if (onMac) projectionWindow.setSimpleFullScreen(false)
        else projectionWindow.setFullScreen(false)
        projectionWindow.setBounds({ x: area.x, y: area.y, width: Math.round(area.width / 2), height: Math.round(area.height / 2) })
        projectionWindow.center()
      } catch (e) {
        log.error('repositionProjectionWindow (windowed) failed', e)
      }
      setTimeout(() => {
        repositioning = false
      }, 700)
    }
    projectionDisplaced = true
    projectionOnProjector = false
    return
  }
  projectionDisplaced = false
  projectionOnProjector = !automaticFallback

  const winDisplay = screen.getDisplayMatching(projectionWindow.getBounds())
  const isFs = onMac ? projectionWindow.isSimpleFullScreen() : projectionWindow.isFullScreen()
  if (!force && winDisplay.id === target.display.id && isFs) return // already correct — leave it alone

  log.info(
    `repositioning projection → ${describeDisplay(target.display, screen.getPrimaryDisplay().id)}`
  )
  repositioning = true
  try {
    if (onMac) projectionWindow.setSimpleFullScreen(false)
    else projectionWindow.setFullScreen(false)
    projectionWindow.setBounds({ x: area.x, y: area.y, width: area.width, height: area.height })
    if (onMac) projectionWindow.setSimpleFullScreen(true)
    else projectionWindow.setFullScreen(true)
  } catch (e) {
    log.error('repositionProjectionWindow failed', e)
  }
  setTimeout(() => {
    repositioning = false
  }, 700)
}

/** Re-place the stage window on its chosen display (or back to a normal window
 *  when there's no spare screen). Shares the `repositioning` guard so the
 *  fullscreen toggle doesn't feed the display-metrics loop. */
function repositionStageWindow(force = false): void {
  keepOperatorFocus(() => repositionStageWindowNow(force))
}
function repositionStageWindowNow(force: boolean): void {
  if (!stageWindow || stageWindow.isDestroyed()) return
  const onMac = process.platform === 'darwin'
  const target = resolveStageTarget()
  const isFs = onMac ? stageWindow.isSimpleFullScreen() : stageWindow.isFullScreen()

  if (target.display) {
    const area = target.display.workArea ?? target.display.bounds
    const winDisplay = screen.getDisplayMatching(stageWindow.getBounds())
    if (!force && isFs && winDisplay.id === target.display.id) return
    log.info(
      `repositioning stage → ${describeDisplay(target.display, screen.getPrimaryDisplay().id)}`
    )
    repositioning = true
    try {
      stageWindow.setAlwaysOnTop(false)
      if (onMac) stageWindow.setSimpleFullScreen(false)
      else stageWindow.setFullScreen(false)
      stageWindow.setBounds({ x: area.x, y: area.y, width: area.width, height: area.height })
      if (onMac) stageWindow.setSimpleFullScreen(true)
      else stageWindow.setFullScreen(true)
    } catch (e) {
      log.error('repositionStageWindow failed', e)
    }
    setTimeout(() => {
      repositioning = false
    }, 700)
  } else if (isFs || force) {
    // No spare screen any more — drop back to a normal window.
    log.info('stage → windowed (no spare screen)')
    repositioning = true
    try {
      if (onMac) stageWindow.setSimpleFullScreen(false)
      else stageWindow.setFullScreen(false)
      stageWindow.setBounds({ width: 900, height: 600 })
      stageWindow.center()
      stageWindow.setAlwaysOnTop(true)
    } catch (e) {
      log.error('repositionStageWindow (windowed) failed', e)
    }
    setTimeout(() => {
      repositioning = false
    }, 700)
  }
}

let displayChangeTimer: ReturnType<typeof setTimeout> | null = null
function onDisplayLayoutChanged(reason: string): void {
  if (repositioning) return // don't react to the metrics-changed events our own move fires
  log.info(`display layout changed: ${reason}`)
  if (displayChangeTimer) clearTimeout(displayChangeTimer)
  displayChangeTimer = setTimeout(() => {
    displayChangeTimer = null
    repositionProjectionWindow()
    repositionStageWindow()
    broadcastDisplayInfo()
  }, 400)
}

// ── Projection control helpers ────────────────────────────────────────────────

function setProjectionBlank(blank: boolean): void {
  projectionState.blank = blank
  sendToProjection('projection:set-blank', blank)
  // The stage monitor's "Congregation" view mirrors the projector, blackout included.
  sendToStage('stage:set-blank', blank)
  // Keep the operator console's blank state in sync (e.g. when the command came
  // from the projection window's Esc key or the phone web remote).
  sendToMain('operator:blank-changed', blank)
}

// ── Projection IPC ────────────────────────────────────────────────────────────

/** Is the congregation screen open and working? Asked by the operator window when it (re)loads. */
ipcMain.handle('projection:is-open', () => ({
  projection: !!projectionWindow && !projectionWindow.isDestroyed() && projectionFailed !== projectionWindow,
  stage: !!stageWindow && !stageWindow.isDestroyed() && stageFailed !== stageWindow,
  blank: projectionState.blank
}))

ipcMain.handle('projection:open', () => {
  log.info('ipc projection:open')
  if (projectionWindow && !projectionWindow.isDestroyed() && projectionFailed === projectionWindow) {
    // its page kept stopping and was left off: the dead window goes and a new one opens with what is live
    log.info('projection:open replaces the congregation window that kept stopping')
    replacedOutputs.add(projectionWindow)
    projectionWindow.destroy()
    projectionWindow = null
    projectionFailed = null
    crashGuards.congregation.reset()
  }
  if (projectionWindow && !projectionWindow.isDestroyed()) {
    keepOperatorFocus(() => projectionWindow!.showInactive()) // already open: shown, but the keyboard stays with the operator
    return
  }
  return new Promise<void>((resolve) => {
    let settled = false
    const done = (): void => {
      if (settled) return
      settled = true
      resolve()
    }
    createProjectionWindow()
    // Resolve as soon as the renderer signals it is listening, or after a
    // safety timeout so the operator UI is never stuck awaiting.
    const readyHandler = (): void => done()
    ipcMain.once('projection:ready', readyHandler)
    setTimeout(() => {
      ipcMain.removeListener('projection:ready', readyHandler)
      done()
    }, 4000)
  })
})

// The operator window asks how slides fit the congregation screen; the screen measures them off screen at its real size and answers
// (projection:measured). Null when the screen is not open or does not answer.
let measureSeq = 0
const measureWaits = new Map<number, (notices: unknown) => void>()
ipcMain.on('projection:measured', (_e, id: number, notices: unknown) => {
  measureWaits.get(id)?.(notices)
  measureWaits.delete(id)
})
ipcMain.handle('projection:measure-slides', (_e, slides: unknown) => new Promise((resolve) => {
  if (!projectionWindow || projectionWindow.isDestroyed()) return resolve(null)
  const id = ++measureSeq
  const timer = setTimeout(() => {
    measureWaits.delete(id)
    resolve(null)
  }, 5000)
  measureWaits.set(id, (notices) => {
    clearTimeout(timer)
    resolve(notices)
  })
  projectionWindow.webContents.send('projection:measure-slides', id, slides)
}))
ipcMain.on('projection:fit-changed', () => sendToMain('projection:fit-changed'))

ipcMain.on('projection:ready', () => {
  log.info('ipc projection:ready — replaying state')
  broadcastDisplayInfo()
  if (projectionState.slide) sendToProjection('projection:show-slide', projectionState.slide)
  sendToProjection('projection:set-font-size', projectionState.fontSize)
  sendToProjection('projection:set-blank', projectionState.blank)
})

ipcMain.handle('projection:close', () => {
  log.info('ipc projection:close')
  if (projectionWindow && !projectionWindow.isDestroyed()) projectionWindow.close()
})

ipcMain.on('projection:show-slide', (_event, slide: SlidePayload) => {
  projectionState = { ...projectionState, slide, blank: false }
  sendToProjection('projection:show-slide', slide)
  // A fresh slide always un-blanks — keep the stage screen in step so it doesn't
  // stay stuck on the clock after an Esc blackout.
  sendToStage('stage:set-blank', false)
})

ipcMain.on('projection:clear', () => {
  projectionState = { ...projectionState, slide: null, blank: false }
  sendToProjection('projection:clear')
  stageState = { current: null, next: null }
  sendToStage('stage:update', stageState)
  sendToStage('stage:set-blank', false)
})

ipcMain.on(
  'projection:alert',
  (_event, payload: unknown) => {
    // a malformed Message is dropped, never thrown on
    const p = alertPayload(payload)
    if (!p) return
    const { message, target } = p
    if (target === 'congregation' || target === 'both') sendToProjection('projection:alert', message)
    if (target === 'stage' || target === 'both') sendToStage('stage:alert', message)
  }
)

ipcMain.on('projection:set-blank', (_event, blank: boolean) => {
  setProjectionBlank(blank)
})

ipcMain.on('projection:set-font-size', (_event, raw: unknown) => {
  // the range settings.json accepts (1.5 to 8): nothing else reaches the live screen or the file
  const size = clampFontSize(raw)
  if (size === null) return
  projectionState.fontSize = size
  try {
    updateSettings({ fontSize: size })
  } catch (e) {
    log.error('persist fontSize failed', e)
  }
  sendToProjection('projection:set-font-size', size)
})

/** The persisted projection text size, so the operator console's Text control
 *  shows the real value (not a hard-coded 100%). */
ipcMain.handle('projection:get-font-size', () => projectionState.fontSize)

// ── Theme (control window only) ───────────────────────────────────────────────

ipcMain.handle('theme:get', () => getSettingsSafe().theme)

ipcMain.handle('theme:set', (_event, theme: 'dark' | 'light') => {
  const next = theme === 'light' ? 'light' : 'dark'
  try {
    updateSettings({ theme: next })
  } catch (e) {
    log.error('persist theme failed', e)
  }
  nativeTheme.themeSource = next
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(next === 'light' ? '#ffffff' : '#0d1117')
  }
  sendToMain('theme:changed', next)
  return next
})

// ── App / update IPC ──────────────────────────────────────────────────────────

ipcMain.handle('app:version', () => app.getVersion())
ipcMain.handle('app:check-update', () => checkForUpdate())
ipcMain.handle('app:update-info', () => getCachedUpdate())
ipcMain.handle('app:open-release-page', () => openReleasePage())
ipcMain.handle('app:download-update', (e) =>
  downloadUpdate(BrowserWindow.fromWebContents(e.sender))
)
// only the installer this run downloaded is ever opened or run; the path the window passes is not used
const noInstaller = { ok: false, error: 'Download the update first.' }
ipcMain.handle('app:run-installer', () => {
  const p = downloadedInstallerPath()
  return p ? runInstaller(p) : noInstaller
})
ipcMain.handle('app:apply-update', () => {
  const p = downloadedInstallerPath()
  return p ? applyUpdate(p) : { ...noInstaller, needsManual: true }
})
// The update's Restart and the Quit BORN button after a manual update: the operator chose to quit there, so it is not asked again.
ipcMain.handle('app:quit', () => {
  quitWithoutAsking = true
  app.quit()
})
// A quit sent by signal (a script, a service manager, `kill`) is not the operator at the window: it quits as it always has, without asking.
// Set up once the app is ready, after Electron's own signal handling, which would otherwise quit first and ask.
function quitBySignalWithoutAsking(): void {
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) {
    process.on(signal, () => {
      quitWithoutAsking = true
      app.quit()
    })
  }
}
// Logging out, restarting or shutting down the computer is not the operator at the window either: the system would wait on the question.
// macOS and Linux say so before they quit the app; on Windows each window is told the session is ending (see createMainWindow).
function sessionEndingWithoutAsking(): void {
  quitWithoutAsking = true
  quitting = true // nor the operator window's close question
}

/** Whether either local database was found corrupted and auto-recovered at
 *  startup — drives the status message so a damaged file reads as exactly
 *  that, never as "needs an internet connection." */
ipcMain.handle('app:data-recovery-info', () => ({
  sermons: getDbRecoveryInfo(),
  library: getLibraryDbRecoveryInfo(),
  queue: queueRecovery,
  settings: getSettingsRecoveryInfo()
}))

// A settings change that could not be saved is said once a run, never shown as if it were kept
let settingsSaveFailureSaid = false
onSettingsSaveFailed(() => {
  if (settingsSaveFailureSaid) return
  settingsSaveFailureSaid = true
  sendToMain('operator:notice', 'Your settings could not be saved (the data folder may be full or read-only). Changes last only until BORN is closed.')
})

/** Opens the folder holding the local databases/settings, so a support
 *  conversation ("go to this folder") doesn't require finding it by hand. */
ipcMain.handle('app:open-data-folder', () => shell.openPath(app.getPath('userData')))

// ── Help / manual IPC ─────────────────────────────────────────────────────────
// The manual itself is Markdown + images read straight from disk (see
// manual.ts) — the renderer never gets raw filesystem access, same arm's-
// length shape as every other IPC call here.

ipcMain.handle('manual:manifest', () => getManualManifest())
ipcMain.handle('manual:page', (_e, relPath: string) => readManualPage(relPath))
ipcMain.handle('manual:image', (_e, relPath: string) => readManualImage(relPath))
// only web and mail links go to the operating system (file:, smb: and custom schemes were passed on)
ipcMain.handle('manual:open-external', (_e, url: string) => (isSafeExternalUrl(url) ? shell.openExternal(url) : undefined))

/** A full page already rendered to self-contained HTML (markdown-it's output
 *  with every image inlined as a data: URL) is handed in from the renderer
 *  rather than re-rendered here, so there's exactly one Markdown rendering
 *  pipeline in the app, not two that could drift apart. */
ipcMain.handle('manual:print-pdf', async (_e, html: string, suggestedName: string) => {
  // printToPDF needs the window to actually paint at least once — `show: false`
  // can hang indefinitely on some platforms, so this parks a real (shown)
  // window off-screen instead, which the operator never sees.
  const printWin = new BrowserWindow({ x: -10000, y: -10000, width: 900, height: 1200, frame: false })
  try {
    await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    const pdfData = await printWin.webContents.printToPDF({ printBackground: true })
    const result = await dialog.showSaveDialog({
      title: 'Save as PDF',
      defaultPath: suggestedName,
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    })
    if (result.canceled || !result.filePath) return { saved: false }
    writeFileSync(result.filePath, pdfData)
    return { saved: true, path: result.filePath }
  } finally {
    printWin.destroy()
  }
})

// ── Display IPC ───────────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** The label a display would show before any operator ever named it — the
 *  same fallback describeDisplay() uses, factored out so the first time a
 *  display is picked as an override it gets seeded with this as its name. */
function defaultNameFor(d: DisplayLike): string {
  return d.label && d.label.trim() ? d.label.trim() : d.internal ? 'Built-in display' : 'Display'
}

/** Every override is backed by a NamedDisplay entry, even one the operator
 *  never explicitly named — the first time a display is picked from the
 *  list, it's auto-named with its raw label so the override persists via
 *  fingerprint matching (see displays.ts) instead of a bare, fragile id. */
function ensureNamedDisplay(displayId: number): NamedDisplay | null {
  const displays = screen.getAllDisplays().map(toDisplayLike)
  const target = displays.find((d) => d.id === displayId)
  if (!target) return null
  const settings = getSettingsSafe()
  const existing = findNamedEntry(displays, target, settings.namedDisplays)
  if (existing) return existing

  const { fingerprint, ordinal } = fingerprintAndOrdinal(displays, target)
  let name = defaultNameFor(target)
  if (settings.namedDisplays.some((n) => n.name === name)) name = `${name} #${displayId}`
  const entry: NamedDisplay = { name, fingerprint, ordinal }
  updateSettings({ namedDisplays: [...settings.namedDisplays, entry] })
  return entry
}

let overlayWindow: BrowserWindow | null = null
let overlayTimer: ReturnType<typeof setTimeout> | null = null

function closeDisplayOverlay(): void {
  if (overlayTimer) {
    clearTimeout(overlayTimer)
    overlayTimer = null
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.close()
  overlayWindow = null
}

/** A frameless, borderless window sized to exactly cover one physical
 *  display — used for both Identify and the test pattern. Deliberately not
 *  a real OS fullscreen transition (setSimpleFullScreen/setFullScreen),
 *  which is visibly slow on macOS; this just needs to appear and vanish
 *  instantly. Closes itself on a click (plain window.close(), which needs
 *  no preload) or after `durationMs`, whichever comes first. */
function showDisplayOverlay(displayId: number, html: string, durationMs: number): boolean {
  const target = screen.getAllDisplays().find((d) => d.id === displayId)
  if (!target) return false
  closeDisplayOverlay()

  const win = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: target.bounds.width,
    height: target.bounds.height,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    show: false,
    backgroundColor: '#0d1117',
    webPreferences: { sandbox: true, contextIsolation: true }
  })
  overlayWindow = win
  win.setAlwaysOnTop(true, 'screen-saver')
  win.once('ready-to-show', () => win.showInactive())
  win.on('closed', () => {
    if (overlayWindow === win) overlayWindow = null
    if (overlayTimer) {
      clearTimeout(overlayTimer)
      overlayTimer = null
    }
  })
  win.loadURL('data:text/html,' + encodeURIComponent(html))
  overlayTimer = setTimeout(() => closeDisplayOverlay(), durationMs)
  return true
}

function identifyOverlayHtml(label: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#7c5cff;display:flex;align-items:center;justify-content:center;
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;cursor:pointer;user-select:none}
.wrap{text-align:center}
.label{font-size:min(9vw,110px);font-weight:800;line-height:1.15;padding:0 48px}
.hint{margin-top:18px;font-size:min(2.6vw,22px);opacity:0.85}
</style></head><body onclick="window.close()">
<div class="wrap"><div class="label">${escapeHtml(label)}</div><div class="hint">Tap to dismiss</div></div>
</body></html>`
}

function testPatternOverlayHtml(label: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#0d1117;display:flex;align-items:center;justify-content:center;
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;cursor:pointer;user-select:none}
.wrap{text-align:center;max-width:82vw}
.sample{font-size:min(6vw,64px);font-weight:700;line-height:1.35}
.hint{margin-top:24px;font-size:min(2.2vw,20px);color:#9aa4b2}
</style></head><body onclick="window.close()">
<div class="wrap"><div class="sample">Sample text — this is what a projected line looks like.</div>
<div class="hint">This is your ${escapeHtml(label)} · tap anywhere to dismiss</div></div>
</body></html>`
}

ipcMain.handle('displays:list', () => displayInfoPayload())

ipcMain.handle('projection:set-display', (_event, displayId: number | null) => {
  log.info(`ipc projection:set-display ${displayId}`)
  const named = displayId != null ? ensureNamedDisplay(displayId) : null
  try {
    updateSettings({ projectionDisplayName: named ? named.name : null })
  } catch (e) {
    log.error('persist projectionDisplayName failed', e)
  }
  repositionProjectionWindow(true)
  repositionStageWindow() // the stage auto-pick depends on where the projection is
  broadcastDisplayInfo()
  return displayInfoPayload()
})

ipcMain.handle('stage:set-display', (_event, displayId: number | null) => {
  log.info(`ipc stage:set-display ${displayId}`)
  const named = displayId != null ? ensureNamedDisplay(displayId) : null
  try {
    updateSettings({ stageDisplayName: named ? named.name : null })
  } catch (e) {
    log.error('persist stageDisplayName failed', e)
  }
  repositionStageWindow(true)
  broadcastDisplayInfo()
  return displayInfoPayload()
})

ipcMain.handle('displays:rename', (_event, displayId: number, rawName: unknown) => {
  // a name that is not text is no name (it threw here)
  const name = textInput(rawName)
  if (!name) return displayInfoPayload()
  const displays = screen.getAllDisplays().map(toDisplayLike)
  const target = displays.find((d) => d.id === displayId)
  if (!target) return displayInfoPayload()

  const settings = getSettingsSafe()
  const existing = findNamedEntry(displays, target, settings.namedDisplays)
  const oldName = existing?.name ?? null
  const { fingerprint, ordinal } = fingerprintAndOrdinal(displays, target)
  const others = settings.namedDisplays.filter((n) => n !== existing && n.name !== name)
  const namedDisplays = [...others, { name, fingerprint, ordinal }]

  // Keep a live override pointed at the same physical display through its
  // own rename, rather than orphaning it back to "Automatic".
  const patch: Partial<AppSettings> = { namedDisplays }
  if (oldName && settings.projectionDisplayName === oldName) patch.projectionDisplayName = name
  if (oldName && settings.stageDisplayName === oldName) patch.stageDisplayName = name

  log.info(`ipc displays:rename #${displayId} → "${name}"`)
  try {
    updateSettings(patch)
  } catch (e) {
    log.error('persist displays:rename failed', e)
  }
  broadcastDisplayInfo()
  return displayInfoPayload()
})

ipcMain.handle('displays:identify', (_event, displayId: number) => {
  const displays = screen.getAllDisplays().map(toDisplayLike)
  const target = displays.find((d) => d.id === displayId)
  if (!target) return false
  const settings = getSettingsSafe()
  const label = nameForDisplay(displays, target, settings.namedDisplays) || defaultNameFor(target)
  return showDisplayOverlay(displayId, identifyOverlayHtml(label), 2500)
})

ipcMain.handle('displays:test-pattern', (_event, displayId: number) => {
  const displays = screen.getAllDisplays().map(toDisplayLike)
  const target = displays.find((d) => d.id === displayId)
  if (!target) return false
  const settings = getSettingsSafe()
  const label = nameForDisplay(displays, target, settings.namedDisplays) || defaultNameFor(target)
  return showDisplayOverlay(displayId, testPatternOverlayHtml(label), 8000)
})

ipcMain.handle('displays:diagnostics', () => displayDiagnosticsText())

// ── Search IPC ────────────────────────────────────────────────────────────────

/** The one place sermon search actually runs — used by the desktop app's IPC
 *  handler and the web remote alike, so results never drift between them. */
async function searchSermons(rawQuery: string, filters: SearchFilters = {}) {
  const query = (rawQuery ?? '').trim()
  if (!query) return []
  const matchMode = filters.matchMode ?? 'phrase'
  log.debug(`search:query "${query}"`, filters)

  try {
    const db = getDb()

    const localCount = db.prepare<[], { n: number }>('SELECT COUNT(*) as n FROM sermons').get()?.n ?? 0
    log.debug(`search:query localCount=${localCount}`)

    if (localCount < 100) {
      log.info(`search:query falling back to server search (localCount=${localCount})`)
      const searchType = matchMode === 'phrase' ? 'ExactPhrase' : 'AllWords'
      const serverResults = await serverSearch(query, searchType)
      if (serverResults.length === 0 && matchMode === 'phrase') {
        return serverSearch(query, 'AllWords')
      }
      return serverResults
    }

    const { sql, extraParams } = buildSearchSQL(filters)
    // no paragraph has the words (a typed sermon code, a word only in a title): the sermon's title line is the answer, as it always was
    const titleLines = (mode: 'phrase' | 'all' | 'any'): Quote[] => {
      const tq = buildTokenQuery(query)
      if (!tq) return []
      const t = buildSearchSQL(filters, { titleLines: true })
      return (db.prepare(t.sql).all(tq, ...t.extraParams, SERMON_SEARCH_LIMIT) as QuoteRow[]).map((r) => rowToQuote(r, mode))
    }

    if (matchMode === 'phrase') {
      try {
        const rows = db
          .prepare(sql)
          .all(buildPhraseQuery(query), ...extraParams, SERMON_SEARCH_LIMIT) as QuoteRow[]
        if (rows.length > 0) {
          log.debug(`search:query phrase match: ${rows.length} results`)
          return rows.flatMap((r) => hitParagraphs(rowToQuote(r, 'phrase'), query, 'phrase')).slice(0, SERMON_SEARCH_LIMIT)
        }
      } catch (e) {
        log.warn('search:query phrase match FTS error', e)
      }
      // No exact phrase hit — fall back to requiring all the words instead
      // of returning nothing.
      try {
        const tokenQuery = buildTokenQuery(query)
        if (!tokenQuery) return []
        const rows = db.prepare(sql).all(tokenQuery, ...extraParams, SERMON_SEARCH_LIMIT) as QuoteRow[]
        log.debug(`search:query phrase-fallback all-words match: ${rows.length} results`)
        if (rows.length === 0) return titleLines('all')
        return rows.flatMap((r) => hitParagraphs(rowToQuote(r, 'all'), query, 'all')).slice(0, SERMON_SEARCH_LIMIT)
      } catch (e) {
        log.error('search:query token match error', e)
        return []
      }
    }

    try {
      const tokenQuery = matchMode === 'any' ? buildAnyWordQuery(query) : buildTokenQuery(query)
      if (!tokenQuery) return []
      const rows = db.prepare(sql).all(tokenQuery, ...extraParams, SERMON_SEARCH_LIMIT) as QuoteRow[]
      log.debug(`search:query ${matchMode} match: ${rows.length} results`)
      if (rows.length === 0) return titleLines(matchMode)
      return rows.flatMap((r) => hitParagraphs(rowToQuote(r, matchMode), query, matchMode)).slice(0, SERMON_SEARCH_LIMIT)
    } catch (e) {
      log.error('search:query token match error', e)
      return []
    }
  } catch (e) {
    log.error('search:query fatal error', e)
    return []
  }
}

ipcMain.handle('search:query', (_event, rawQuery: string, filters: SearchFilters = {}) =>
  searchSermons(rawQuery, filters)
)

/** Called whenever a sermon quote is queued or projected, from the desktop
 *  app or the web remote alike — feeds "Recently Played" on both. */
ipcMain.on(
  'sermons:note-used',
  (
    _event,
    quote: { sermonId: number; sermonTitle: string; dateCode: string; paragraphIndex: number; paragraphRef: string; text: string }
  ) => {
    try {
      const prev = getSettingsSafe().recentQuotes ?? []
      const next = [
        quote,
        ...prev.filter((q) => !(q.sermonId === quote.sermonId && q.paragraphRef === quote.paragraphRef))
      ].slice(0, 8)
      updateSettings({ recentQuotes: next })
    } catch (e) {
      log.error('sermons:note-used failed', e)
    }
  }
)

ipcMain.handle('sermons:recent', () => getSettingsSafe().recentQuotes ?? [])
ipcMain.handle('sermons:clear-recent', () => updateSettings({ recentQuotes: [] }))

/** Sermons preached on today's calendar date, any year — backs the Browse
 *  hub's "On This Day" card and the search empty state's same pull. */
ipcMain.handle('browse:on-this-day', () => {
  try {
    const now = new Date()
    return getOnThisDay(getDb(), now.getMonth() + 1, now.getDate())
  } catch (e) {
    log.error('browse:on-this-day error', e)
    return []
  }
})

/** The remote's sermon search: same searchSermons the desktop uses (plus the
 *  optional date-code filter it doesn't expose), with the matched term
 *  wrapped in <mark> server-side so the remote never re-implements — and
 *  can't drift from — the app's own highlighting rules. Also ships the same
 *  one-paragraph-per-slide split quoteToItem() computes for every other
 *  surface — a source row can legitimately span several numbered
 *  paragraphs ("156-157"), and without this the remote's preview had no
 *  slide list to show at all, just that whole span as one undivided block,
 *  even though projecting it already correctly split by paragraph. */
async function searchSermonsForRemote(query: string, dateCode?: string): Promise<unknown[]> {
  const rows = (await searchSermons(query, dateCode ? { dateCode } : {})) as Quote[]
  // The desktop's own cap (MAX_SEARCH_RESULTS, 25000) is sized for a virtual
  // scrolled desktop list — sent to a phone browser as-is, a common-word
  // search built a ~75MB DOM and put the whole remote session at risk.
  // Cut down hard before it ever reaches the wire.
  return rows.slice(0, MAX_REMOTE_RESULTS).map((r) => ({
    ...r,
    // without the leading paragraph number, as on the desktop: the phone shows it already as ¶75
    highlightedText: highlightToHtml(hitBody(r.text), query, r.matchType ?? 'all'),
    slides: quoteToItem(r).slides
  }))
}

/** The web remote's one Bible search box, unlike the desktop app's separate
 *  Reference/Keyword modes — tries it as a reference first (reusing the exact
 *  same lookupPassage the app itself uses), then falls back to a phrase
 *  search, then an "any word" search, same fallback order SearchBar already
 *  uses for sermons. */
/** 'all' | 'ot' | 'nt' | a book number, as a string over the wire. */
function rangeForRemoteScope(scope?: string): BibleSearchRange | undefined {
  if (!scope || scope === 'all') return undefined
  if (scope === 'ot') return { bookFrom: 1, bookTo: 39 }
  if (scope === 'nt') return { bookFrom: 40, bookTo: 66 }
  const n = Number(scope)
  return Number.isFinite(n) && n > 0 ? { bookFrom: n, bookTo: n } : undefined
}

async function searchBibleForRemote(query: string, scope?: string): Promise<unknown> {
  const q = (query ?? '').trim()
  if (!q) return { kind: 'hits', hits: [] }
  const translation = getWebRemoteTranslation()
  const range = rangeForRemoteScope(scope)

  // A reference always means exactly that reference, regardless of scope —
  // scope only narrows a keyword search.
  const passage = lookupPassage(q, translation)
  if (!('error' in passage)) return { kind: 'passage', passage }

  const phraseHits = searchBible(q, translation, BIBLE_SEARCH_LIMIT, 'phrase', range)
  if (phraseHits.length > 0) return { kind: 'hits', hits: phraseHits.slice(0, MAX_REMOTE_RESULTS) }

  const anyHits = searchBible(q, translation, BIBLE_SEARCH_LIMIT, 'any', range)
  if (anyHits.length > 0) return { kind: 'hits', hits: anyHits.slice(0, MAX_REMOTE_RESULTS) }

  return { kind: 'error', message: `No matches for "${q}".` }
}

/** Book grid for the remote's Bible tab — the same 66-book list the desktop
 *  Books drawer uses, so abbreviations and chapter counts never disagree. */
function bibleBooksForRemote(): unknown {
  return BIBLE_BOOKS
}

/** One chapter's verses, for the remote's tap-a-book → tap-a-chapter drill.
 *  Always the desktop's current translation — the remote has no picker of
 *  its own, so it never shows different wording than what's on screen. */
async function bibleChapterForRemote(bookNum: number, chapter: number): Promise<unknown> {
  const translation = getWebRemoteTranslation()
  const book = bookByNum(bookNum)
  if (!book) return { error: 'Unknown book.' }
  return lookupPassage(`${book.name} ${chapter}`, translation)
}

// ── Queue navigation relay (projection window → main window) ──────────────────

ipcMain.on('queue:navigate', (_event, dir: 'prev' | 'next') => {
  sendToMain('queue:navigate', dir)
})

// ── Queue persistence ─────────────────────────────────────────────────────────

/** The saved queue could not be read at start (it was kept aside): the operator is told instead of finding an empty queue. */
let queueRecovery: { recovered: boolean; keptAs: string | null } = { recovered: false, keptAs: null }
ipcMain.handle('queue:load', () => {
  // A damaged queue.json is kept aside (queue.corrupt-<time>.json) rather than silently replaced by the next save.
  const r = readJsonReporting<unknown[]>(join(app.getPath('userData'), 'queue.json'), [])
  if (r.unreadable) queueRecovery = { recovered: true, keptAs: r.keptAs ? basename(r.keptAs) : null }
  return withoutBibleNotes(r.value, 'the saved queue')
})

/** A service or queue saved while the Bible still carried the translators' marginal notes keeps them in its own copy of each passage: they
 *  are taken off as it is opened (savedBibleText.ts). Never stops it from opening. */
function withoutBibleNotes<T>(items: T, what: string): T {
  try {
    const { trimmed } = trimSavedBibleNotes(items, libraryVerseText)
    if (trimmed > 0) log.info(`${what}: a note was taken off ${trimmed} Bible page(s)`)
  } catch (e) {
    log.error(`${what}: its Bible pages could not be checked for notes`, e)
  }
  return items
}

// A save that fails (a full disk, a read-only folder) is said to the operator once; the queue stays in the window and every change tries
// again. Once a save works again, a later failure is said again.
let queueSaveFailing = false
ipcMain.on('queue:save', (_event, items: unknown) => {
  try {
    const queuePath = join(app.getPath('userData'), 'queue.json')
    writeFileAtomic(queuePath, JSON.stringify(items))
    queueSaveFailing = false
  } catch (e) {
    log.error('queue:save error', e)
    if (!queueSaveFailing) {
      queueSaveFailing = true
      sendToMain('operator:notice', 'The Service Queue could not be saved (the data folder may be full or read-only). It stays here in the window, and BORN tries again with your next change.')
    }
  }
})

// ── Stage View IPC ────────────────────────────────────────────────────────────

ipcMain.handle('stage:open', () => {
  log.info('ipc stage:open')
  if (stageWindow && !stageWindow.isDestroyed() && stageFailed === stageWindow) {
    replacedOutputs.add(stageWindow)
    stageWindow.destroy()
    stageWindow = null
    stageFailed = null
    crashGuards.stage.reset()
  }
  if (stageWindow && !stageWindow.isDestroyed()) {
    keepOperatorFocus(() => stageWindow!.showInactive())
    return
  }
  return new Promise<void>((resolve) => {
    let settled = false
    const done = (): void => {
      if (settled) return
      settled = true
      resolve()
    }
    createStageWindow()
    const readyHandler = (): void => done()
    ipcMain.once('stage:ready', readyHandler)
    setTimeout(() => {
      ipcMain.removeListener('stage:ready', readyHandler)
      done()
    }, 4000)
  })
})

ipcMain.on('stage:ready', () => {
  sendToStage('stage:update', stageState)
  sendToStage('stage:set-blank', projectionState.blank)
  sendToStage('stage:display-info', displayInfoPayload())
})

ipcMain.handle('stage:close', () => {
  if (stageWindow && !stageWindow.isDestroyed()) stageWindow.close()
})

ipcMain.on('stage:update', (_event, data: StageState) => {
  stageState = data ?? { current: null, next: null }
  sendToStage('stage:update', stageState)
})

// ── Web Remote IPC ────────────────────────────────────────────────────────────

ipcMain.on('webremote:sync', (_event, state) => {
  const open = !!projectionWindow && !projectionWindow.isDestroyed()
  updateWebRemoteState(withLiveScreen(state, open ? { slide: projectionState.slide, blank: projectionState.blank } : null))
})

function currentNetworks(): RemoteNetwork[] {
  return listNetworks(readInterfaces(), getNetworkMeta())
}

function usableNetworkAddresses(): string[] {
  return currentNetworks()
    .filter((n) => n.usable)
    .map((n) => n.address)
}

/** Remember which of this computer's networks a phone really connected
 *  through, so the panel shows that one first next time. */
setPhoneViaListener((viaAddress) => {
  const net = currentNetworks().find((n) => n.address === viaAddress)
  if (!net) return
  const prev = getSettingsSafe().remoteLastPhoneNetwork
  if (prev && prev.name === net.name && prev.address === net.address) return
  updateSettings({ remoteLastPhoneNetwork: { name: net.name, address: net.address } })
})

ipcMain.handle('webremote:ip', () => {
  if (!isWebRemoteAvailable()) {
    return {
      available: false,
      url: '',
      ipUrl: '',
      hostnameUrl: null,
      port: REMOTE_PORT,
      networks: [],
      selectedId: null,
      reason: null
    }
  }
  const networks = currentNetworks()
  const choice = chooseDefault(networks, getSettingsSafe().remoteLastPhoneNetwork)
  return {
    ...buildRemoteConnectionInfo(choice.network?.address ?? 'localhost', getMdnsHostname(), REMOTE_PORT),
    port: REMOTE_PORT,
    networks,
    selectedId: choice.network?.id ?? null,
    reason: choice.reason
  }
})

/** Backs the "Remote connection check" panel — everything an operator (or
 *  support, reading a copied dump) needs to see why a phone can't connect,
 *  since the panel otherwise only knows "the server bound" and has no way to
 *  know whether anything on the LAN can actually reach it. `selectedId` is
 *  the network the panel's QR is currently showing. */
ipcMain.handle('webremote:diagnostics', async (_event, selectedId?: string) => {
  const networks = currentNetworks()
  const choice = chooseDefault(networks, getSettingsSafe().remoteLastPhoneNetwork)
  const qr = networks.find((n) => n.id === selectedId) ?? choice.network
  const available = isWebRemoteAvailable()
  const probes = available
    ? await probeAddresses(
        networks.map((n) => n.address),
        REMOTE_PORT
      )
    : []
  const phones = getPhoneConnections()
  return {
    available,
    port: REMOTE_PORT,
    chosenIp: qr?.address ?? 'localhost',
    adapters: networks.map((n) => {
      const probe = probes.find((p) => p.address === n.address)
      return {
        name: n.name,
        label: n.label,
        address: n.address,
        virtual: !n.usable && n.kind !== 'other',
        usable: n.usable,
        hiddenReason: n.hiddenReason,
        chosen: n.id === qr?.id,
        reachable: probe ? probe.ok : null,
        reachError: probe?.error ?? null
      }
    }),
    mdnsHostname: getMdnsHostname(),
    connectedPhones: getConnectedPhoneCount(),
    phones,
    hints: buildDiagnosticHints({
      platform: process.platform,
      networks,
      probes,
      phoneCount: phones.length
    }),
    firewallCommands: process.platform === 'win32' ? windowsFirewallCommands(REMOTE_PORT) : [],
    recentLogLines: log.getRecentLines(40),
    platform: process.platform
  }
})

// ── Service file IPC ──────────────────────────────────────────────────────────

/** Record a service file at the top of the recents list (deduped, capped). */
function rememberService(path: string): void {
  try {
    const prev = getSettingsSafe().recentServices ?? []
    const next = [path, ...prev.filter((p) => p !== path)].slice(0, 8)
    updateSettings({ recentServices: next })
  } catch (e) {
    log.error('rememberService failed', e)
  }
}

// BORN service files are plain JSON with a `.born` extension. Older files used
// `.bpservice`; the open dialog still accepts them.
ipcMain.handle('service:save', async (_event, items: unknown) => {
  log.info('ipc service:save')
  const result = await dialog.showSaveDialog({
    filters: [{ name: 'BORN Service', extensions: ['born'] }],
    defaultPath: 'Sunday service.born'
  })
  if (result.canceled || !result.filePath) return false
  try {
    writeFileAtomic(result.filePath, JSON.stringify(items, null, 2))
  } catch (e) {
    // a read-only folder, a full disk, a removed USB stick: the operator is told, nothing is half-written
    log.error('service:save failed', e)
    return 'failed'
  }
  rememberService(result.filePath)
  return true
})

ipcMain.handle('service:open', async () => {
  log.info('ipc service:open')
  const result = await dialog.showOpenDialog({
    filters: [{ name: 'BORN Service', extensions: ['born', 'bpservice'] }],
    properties: ['openFile']
  })
  if (result.canceled || !result.filePaths[0]) return null
  const path = result.filePaths[0]
  try {
    const data = JSON.parse(readFileSync(path, 'utf-8'))
    rememberService(path)
    return withoutBibleNotes(data, basename(path))
  } catch (e) {
    log.error(`service:open failed for ${path}`, e)
    throw new Error(`Couldn't read "${basename(path)}" — it may be damaged or empty.`)
  }
})

/** "Import" — additive alongside "Open" above (which replaces the whole
 *  queue): lets the operator combine a song leader's and a preacher's
 *  separately-saved files into one active queue instead of only ever having
 *  one file open at a time. Multi-select, so combining two files is one
 *  dialog, not two. Each file's name (minus extension) comes back as a
 *  fallback label for the renderer to tag onto any item that doesn't
 *  already carry its own `source` — an old file saved before per-item
 *  source tags existed. */
ipcMain.handle('service:import', async () => {
  log.info('ipc service:import')
  const result = await dialog.showOpenDialog({
    filters: [{ name: 'BORN Service', extensions: ['born', 'bpservice'] }],
    properties: ['openFile', 'multiSelections']
  })
  if (result.canceled || result.filePaths.length === 0) return { files: [], failed: [] }
  const files: Array<{ name: string; items: unknown }> = []
  const failed: string[] = []
  for (const path of result.filePaths) {
    const name = basename(path).replace(/\.(born|bpservice)$/, '')
    try {
      const data = JSON.parse(readFileSync(path, 'utf-8'))
      rememberService(path)
      files.push({ name, items: withoutBibleNotes(data, basename(path)) })
    } catch (e) {
      log.error(`service:import failed for ${path}`, e)
      failed.push(name)
    }
  }
  return { files, failed }
})

ipcMain.handle('service:recents', () => {
  const paths = getSettingsSafe().recentServices ?? []
  return paths
    .filter((p) => existsSync(p))
    .map((p) => ({
      path: p,
      name: basename(p).replace(/\.(born|bpservice)$/, ''),
      mtimeMs: statSync(p).mtimeMs
    }))
})

/** Shared by the `service:open-path` IPC handler and the web remote's
 *  "Open a saved service" — reads a service file straight off disk, no
 *  native dialog, so it works the same whether the desktop or a phone asked. */
function openServiceFile(path: string): unknown | null {
  try {
    if (!existsSync(path)) return null
    const data = JSON.parse(readFileSync(path, 'utf-8'))
    rememberService(path)
    return withoutBibleNotes(data, basename(path))
  } catch (e) {
    log.error('openServiceFile failed', e)
    return null
  }
}

ipcMain.handle('service:open-path', (_event, path: string) => openServiceFile(path))

// Church WiFi's remote has no native file dialog to hand off to — a save
// initiated there writes straight to a fixed folder under a name the
// operator typed, and joins the exact same recents list the desktop's own
// Save (with its OS picker) already uses, so there's one unified history.
const REMOTE_SAVE_DIR = (): string => {
  const dir = join(app.getPath('userData'), 'saved-services')
  try {
    mkdirSync(dir, { recursive: true })
  } catch {
    /* already exists */
  }
  return dir
}

// The phone's Save: the operator window holds the queue, so it does the save and reports back here; the phone is then answered with
// the real result instead of "Saved" whatever happened. No answer within 15 s counts as a failed save.
let remoteSaveSeq = 0
const remoteSaves = new Map<number, (ok: boolean) => void>()
function saveQueueFromRemote(win: BrowserWindow, name: string): Promise<{ ok: boolean }> {
  const id = ++remoteSaveSeq
  return new Promise((resolve) => {
    const timer = setTimeout(() => { remoteSaves.delete(id); resolve({ ok: false }) }, 15_000)
    remoteSaves.set(id, (ok) => { clearTimeout(timer); remoteSaves.delete(id); resolve({ ok }) })
    win.webContents.send('webremote:save-queue', name, id)
  })
}
ipcMain.on('webremote:save-queue-result', (_event, id: number, ok: boolean) => remoteSaves.get(id)?.(ok === true))

ipcMain.handle('service:save-named', (_event, name: string, items: unknown) => {
  const safeName = safeServiceFileName(name)
  const path = join(REMOTE_SAVE_DIR(), `${safeName}.born`)
  try {
    writeFileAtomic(path, JSON.stringify(items, null, 2))
    rememberService(path)
    return true
  } catch (e) {
    log.error('service:save-named failed', e)
    return false
  }
})

// ── Autocomplete IPC ──────────────────────────────────────────────────────────

ipcMain.handle('autocomplete:suggestions', async (_event, wordPart: string) => {
  try {
    return await fetchAutocompleteSuggestions(wordPart)
  } catch {
    return []
  }
})

ipcMain.handle(
  'autocomplete:count',
  async (_event, text: string, searchType: 'AllWords' | 'ExactPhrase') => {
    try {
      return await fetchHitsCountPreview(text, searchType)
    } catch {
      return 0
    }
  }
)

// ── Server search (fallback) ──────────────────────────────────────────────────

ipcMain.handle('search:server', (_event, text: string, searchType: 'AllWords' | 'ExactPhrase') => {
  return serverSearch(text, searchType)
})

// ── Browse IPC ────────────────────────────────────────────────────────────────

// online when The Table answers (it may have newer series), the bundled copy when it does not
ipcMain.handle('browse:series', async () => { const online = await fetchAllSeries(); return online.length > 0 ? online : loadBundledSeries() })
ipcMain.handle('browse:states', () => fetchAllStates())
ipcMain.handle('browse:cities', () => fetchAllCities())
ipcMain.handle('browse:date-groups', () => {
  try {
    const groups = getLocalDateGroups(getDb())
    if (groups.length > 0) return groups
  } catch (e) {
    log.warn('local date groups failed, falling back to online', e)
  }
  return fetchAllDateGroups()
})
ipcMain.handle('browse:date-tree', () => {
  try {
    return getLocalDateTree(getDb())
  } catch (e) {
    log.error('browse:date-tree error', e)
    return { years: [], undatedIds: [] }
  }
})
ipcMain.handle('browse:duration-groups', () => {
  try {
    const groups = getLocalDurationGroups(getDb())
    if (groups.length > 0) return groups
  } catch (e) {
    log.warn('local duration groups failed, falling back to online', e)
  }
  return fetchAllDurationGroups()
})
ipcMain.handle('browse:location', () => {
  try {
    return getLocalLocationTree(getDb())
  } catch (e) {
    log.error('browse:location error', e)
    return []
  }
})

function getSermonsByIdsFor(ids: number[]): unknown[] {
  log.debug(`browse:sermons-by-ids count=${ids?.length ?? 0}`)
  try {
    const db = getDb()
    if (!ids || ids.length === 0) return []
    const placeholders = ids.map(() => '?').join(',')
    return db
      .prepare(
        `SELECT id, date_code, title, para_count, duration_min, is_book FROM sermon_index WHERE id IN (${placeholders}) ORDER BY date_code`
      )
      .all(...ids)
  } catch (e) {
    log.error('browse:sermons-by-ids error', e)
    return []
  }
}

ipcMain.handle('browse:sermons-by-ids', (_event, ids: number[]) => getSermonsByIdsFor(ids))

/** Every paragraph of one sermon, bundled-English first, translating and
 *  caching on demand — used by the desktop's own Browse/follow views and the
 *  remote's sermon detail view alike. */
async function getSermonParagraphsFor(sermonId: number, language: string): Promise<unknown[]> {
  log.debug(`browse:sermon-paragraphs sermonId=${sermonId} lang=${language}`)

  /** The bundled English paragraphs for this sermon — always available offline. */
  const englishLocal = (): Array<Record<string, unknown>> => {
    try {
      const db = getDb()
      const rows = db
        .prepare<
          [number],
          { id: number; paragraph_ref: string; text: string; date_code: string; title: string }
        >(
          `SELECT p.id, p.paragraph_ref, p.text, s.date_code, s.title
           FROM paragraphs p
           JOIN sermons s ON s.id = p.sermon_id
           WHERE p.sermon_id = ? ORDER BY p.paragraph_index, p.id`
        )
        .all(Number(sermonId))
      return rows.map((r, i) => ({
        text: cleanSourceText(r.text), // display only — see sourceText.ts
        sermonTitle: r.title,
        dateCode: r.date_code,
        sermonId: Number(sermonId),
        paragraphIndex: i,
        paragraphRef: stableParagraphRef(r.paragraph_ref, r.id),
        language: 'en'
      }))
    } catch (e) {
      log.error('englishLocal paragraphs error', e)
      return []
    }
  }

  try {
    const db = getDb()
    const lang = language || 'en'

    if (lang === 'en') {
      const rows = englishLocal()
      if (rows.length > 0) return rows
    } else {
      const cached = db
        .prepare<[number, string], { paragraph_ref: string; paragraph_index: number; text: string }>(
          `SELECT paragraph_ref, paragraph_index, text FROM translated_paragraphs
           WHERE sermon_id = ? AND language = ? ORDER BY paragraph_index`
        )
        .all(sermonId, lang)
      if (cached.length > 0) {
        const meta = db
          .prepare<[number], { date_code: string; title: string }>(
            'SELECT date_code, title FROM sermons WHERE id = ?'
          )
          .get(sermonId)
        return cached.map((r) => ({
          text: r.text,
          sermonTitle: meta?.title ?? '',
          dateCode: meta?.date_code ?? '',
          sermonId,
          paragraphIndex: r.paragraph_index,
          paragraphRef: r.paragraph_ref,
          language: lang
        }))
      }
    }

    const content = await fetchSermonContent(sermonId, lang)
    if (!content) return englishLocal() // never leave the operator with an empty sermon

    if (lang !== 'en') {
      const insertSermon = db.prepare(
        'INSERT OR IGNORE INTO translated_sermons (sermon_id, language, title) VALUES (?, ?, ?)'
      )
      const insertPara = db.prepare(
        'INSERT OR IGNORE INTO translated_paragraphs (sermon_id, language, paragraph_ref, paragraph_index, text) VALUES (?, ?, ?, ?, ?)'
      )
      db.transaction(() => {
        insertSermon.run(sermonId, lang, content.title)
        for (const s of content.sections) {
          insertPara.run(sermonId, lang, s.ref, s.index, s.text)
        }
      })()
    }

    return content.sections.map((s) => ({
      text: s.text,
      sermonTitle: content.title,
      dateCode: content.dateCode,
      sermonId,
      paragraphIndex: s.index,
      paragraphRef: s.ref,
      language: lang
    }))
  } catch (e) {
    log.error('browse:sermon-paragraphs error', e)
    return englishLocal()
  }
}

ipcMain.handle('browse:sermon-paragraphs', (_event, sermonId: number, language: string) =>
  getSermonParagraphsFor(sermonId, language)
)

// ── Subtitles IPC ─────────────────────────────────────────────────────────────

ipcMain.handle('sermon:subtitles', (_event, sermonId: number, language: string) => {
  return fetchSubtitles(sermonId, language || 'en')
})

// ── Bible IPC ─────────────────────────────────────────────────────────────────

ipcMain.handle('bible:translations', () => {
  try {
    return getBibleTranslations()
  } catch (e) {
    log.error('bible:translations error', e)
    return []
  }
})

ipcMain.handle('bible:lookup', (_event, reference: string, translation: string) =>
  lookupPassage(reference, translation)
)

ipcMain.handle(
  'bible:search',
  (
    _event,
    query: string,
    translation: string,
    mode?: BibleSearchMode,
    range?: BibleSearchRange
  ) => searchBible(query, translation, BIBLE_SEARCH_LIMIT, mode, range)
)

ipcMain.handle(
  'bible:adjacent-verse',
  (_event, translation: string, bookNum: number, chapter: number, verse: number, direction: 'next' | 'prev') =>
    getAdjacentVerse(translation, bookNum, chapter, verse, direction)
)

/** Called whenever a reference is looked up or projected on the desktop —
 *  feeds the "Recently Looked Up" shortlist on the Bible tab's Search empty
 *  state, mirroring songs:note-used above. Desktop-only for now: the remote's
 *  Bible tab has no equivalent surface yet. */
ipcMain.on('bible:note-used', (_event, reference: string, translation: string) => {
  try {
    const prev = getSettingsSafe().recentBibleRefs ?? []
    const next = [{ reference, translation }, ...prev.filter((r) => r.reference !== reference)].slice(0, 8)
    updateSettings({ recentBibleRefs: next })
  } catch (e) {
    log.error('bible:note-used failed', e)
  }
})

ipcMain.handle('bible:recent', () => getSettingsSafe().recentBibleRefs ?? [])
ipcMain.handle('bible:clear-recent', () => updateSettings({ recentBibleRefs: [] }))

// ── Songs IPC ─────────────────────────────────────────────────────────────────

ipcMain.handle('songs:search', (_event, query: string) => searchSongs(query))
ipcMain.handle('songs:get', (_event, id: number) => getSong(id))
ipcMain.handle('songs:delete', (_event, id: number) => deleteSong(id))

// Queue-import song matching — read-only, safe to call before the operator
// has decided anything (see queueSongImport.ts's own header comment).
ipcMain.handle('songs:match-for-import', (_event, incoming: SongToMatch[]) => matchQueueSongs(incoming))
ipcMain.handle('songs:commit-import', (_event, groups: SongGroupToAdd[]) => commitSongImportDecisions(groups))

/** Sets or clears a song's key (null = explicitly unknown, not an error).
 *  On success, remembers it in recentKeys so the picker can surface it —
 *  clearing a key isn't "used," so only a real key value is remembered.
 *  Shared by the desktop IPC handler and the web remote's /command action
 *  below — both are a pure data write, neither needs a round-trip through
 *  the renderer the way project/queue actions do. */
function applyUpdateSongKey(id: number, key: string | null): boolean {
  const ok = updateSongKey(id, key)
  if (ok && key !== null) {
    try {
      const prev = getSettingsSafe().recentKeys ?? []
      const next = [key, ...prev.filter((x) => x !== key)].slice(0, 4)
      updateSettings({ recentKeys: next })
    } catch (e) {
      log.error('songs:update-key recentKeys failed', e)
    }
  }
  return ok
}
ipcMain.handle('songs:update-key', (_event, id: number, key: string | null) => applyUpdateSongKey(id, key))
ipcMain.handle('songs:recent-keys', () => getSettingsSafe().recentKeys ?? [])


/** Called whenever a song is queued or projected, from the desktop app or
 *  the web remote alike — feeds the "Recently Played" shortlist both surfaces
 *  show under Browse. */
ipcMain.on('songs:note-used', (_event, id: number) => {
  try {
    const prev = getSettingsSafe().recentSongIds ?? []
    const next = [id, ...prev.filter((x) => x !== id)].slice(0, 8)
    updateSettings({ recentSongIds: next })
  } catch (e) {
    log.error('songs:note-used failed', e)
  }
})

function recentSongSummaries(): unknown[] {
  const ids = getSettingsSafe().recentSongIds ?? []
  return ids.map((id) => getSong(id)).filter((s): s is NonNullable<typeof s> => !!s).map((s) => ({
    id: s.id,
    title: s.title,
    author: s.author,
    songKey: s.songKey,
    slideCount: s.slides.length,
    source: s.source
  }))
}

function clearRecentSongs(): void {
  updateSettings({ recentSongIds: [] })
}

ipcMain.handle('songs:recent', () => recentSongSummaries())
ipcMain.handle('songs:clear-recent', () => clearRecentSongs())

ipcMain.handle('songs:import', async () => {
  // On Windows and Linux one dialog cannot pick files AND folders (it shows a folder chooser only, so a single .pro, .docx or .pdf could not be
  // chosen). There the operator says which first; macOS keeps the one dialog that does both.
  const steps = songImportPickers(process.platform)
  let props = steps[0]
  if (steps.length > 1) {
    const opts = { type: 'question' as const, title: 'Import songs', message: 'Import song files, or every song file in a folder?', buttons: ['Choose files…', 'Choose a folder…', 'Cancel'], defaultId: 0, cancelId: 2 }
    const which = mainWindow && !mainWindow.isDestroyed() ? await dialog.showMessageBox(mainWindow, opts) : await dialog.showMessageBox(opts)
    if (which.response === 2) return null
    props = steps[which.response]
  }
  const result = await dialog.showOpenDialog({
    title: 'Import songs',
    properties: props,
    filters: [
      {
        name: 'Song files',
        extensions: ['pro', 'pro7', 'xml', 'cho', 'crd', 'chordpro', 'chopro', 'txt', 'docx', 'pdf']
      }
    ]
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return importSongs(result.filePaths)
})

ipcMain.handle('songs:parse-pasted-text', (_event, text: string, titleHint?: string) =>
  parsePastedText(text, titleHint)
)

ipcMain.handle('songs:commit-reviewed', (_event, song: ParsedSong, originPath?: string) =>
  commitReviewedSong(song, originPath)
)

// Online import (Hymnary.org + the Cyber Hymnal) — desktop-only (never
// offered on the remote): a deliberate, occasional lookup, not something to
// build a live-service dependency on. See songs.ts / hymnary.ts /
// cyberHymnal.ts for the actual fetch and each source's PD gate.
ipcMain.handle('songs:online-search', (_event, query: string) => onlineSongSearch(query))
ipcMain.handle('songs:online-preview', (_event, url: string, source: 'hymnary' | 'cyberhymnal') =>
  onlineSongPreview(url, source)
)
ipcMain.handle(
  'songs:online-import',
  (_event, url: string, source: 'hymnary' | 'cyberhymnal', edited: ParsedSong) =>
    onlineSongImport(url, source, edited)
)

// ── Languages IPC ─────────────────────────────────────────────────────────────

ipcMain.handle('languages:list', () => fetchLanguages())

ipcMain.handle(
  'languages:translate-quote',
  async (_event, sermonId: number, paragraphRef: string, language: string) => {
    try {
      const db = getDb()
      const cached = db
        .prepare<[number, string, string], { text: string }>(
          'SELECT text FROM translated_paragraphs WHERE sermon_id = ? AND language = ? AND paragraph_ref = ?'
        )
        .get(sermonId, language, paragraphRef)
      if (cached) return cached.text

      const content = await fetchSermonContent(sermonId, language)
      if (!content) return null

      const insertSermon = db.prepare(
        'INSERT OR IGNORE INTO translated_sermons (sermon_id, language, title) VALUES (?, ?, ?)'
      )
      const insertPara = db.prepare(
        'INSERT OR IGNORE INTO translated_paragraphs (sermon_id, language, paragraph_ref, paragraph_index, text) VALUES (?, ?, ?, ?, ?)'
      )
      db.transaction(() => {
        insertSermon.run(sermonId, language, content.title)
        for (const s of content.sections) {
          insertPara.run(sermonId, language, s.ref, s.index, s.text)
        }
      })()

      const match = content.sections.find((s) => s.ref === paragraphRef)
      return match?.text ?? null
    } catch (e) {
      log.error('languages:translate-quote error', e)
      return null
    }
  }
)

// ── Indexer IPC ───────────────────────────────────────────────────────────────

ipcMain.handle('indexer:status', () => {
  try {
    return getIndexerStatus()
  } catch (e) {
    log.error('indexer:status error', e)
    return { status: 'idle', scanned: 0, total: 1218, indexed: 0, errors: 0 }
  }
})

ipcMain.handle('indexer:start', (_event, opts?: { forceRefresh?: boolean }) => {
  log.info(`ipc indexer:start (manual${opts?.forceRefresh ? ', forceRefresh' : ''})`)
  if (mainWindow && !mainWindow.isDestroyed()) {
    startIndexer(mainWindow, opts?.forceRefresh)
  }
})

ipcMain.handle('indexer:stop', () => {
  log.info('ipc indexer:stop')
  stopIndexer()
})

// ── App lifecycle ─────────────────────────────────────────────────────────────

// Every page the app makes gets the same guard: no new windows, no leaving the app's own pages
const isAppPage = appPageTest(join(__dirname, '../renderer'), isDev ? process.env['ELECTRON_RENDERER_URL'] : undefined)
app.on('web-contents-created', (_e, wc) => guardWebContents(wc as never, isAppPage, (m) => log.warn(m)))

app.whenReady().then(async () => {
  quitBySignalWithoutAsking()
  powerMonitor.on('shutdown', sessionEndingWithoutAsking)
  log.boot()
  // only the browser permissions the app uses are given (every request was granted before)
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const ok = ALLOWED_PERMISSIONS.has(permission)
    if (!ok) log.warn(`refused the browser permission "${permission}"`)
    callback(ok)
  })
  app.setName('Branham or Nothing')
  // Dev-only escape hatch, same purpose as BORN_USER_DATA_DIR — routes this
  // instance's network traffic at an address nothing listens on, so every
  // fetch fails fast with a real connection error instead of actually
  // leaving the LAN. Scoped to this Electron session only; never touches
  // the host machine's own network config. Never set for a real install.
  if (process.env.BORN_OFFLINE) {
    await session.defaultSession.setProxy({ proxyRules: '127.0.0.1:1' })
    log.info('BORN_OFFLINE set — network traffic routed to a dead proxy')
  }
  // electron-builder applies build/icons/* only when packaging — set the
  // Dock icon explicitly in dev so `npm run dev` previews the real icon too.
  if (!app.isPackaged && process.platform === 'darwin') {
    const devIconPath = join(app.getAppPath(), 'build/icons/icon.png')
    if (existsSync(devIconPath)) app.dock?.setIcon(devIconPath)
  }
  projectionState.fontSize = getSettingsSafe().fontSize
  nativeTheme.themeSource = getSettingsSafe().theme
  // Open (and integrity-check) both local databases before any window
  // exists, so a damaged file is already quarantined-and-reseeded — and
  // the recovery info is already known — by the time the renderer asks
  // for it. Opening here is the same lazy-init getDb()/getLibraryDb()
  // would do on first real use anyway; doing it explicitly just removes
  // the race between that first use and the renderer's own status check.
  // A library that cannot be opened must not stop the window from appearing (it is logged; searches then report it).
  try { getDb() } catch (e) { log.error('startup: the sermon library could not be opened', e) }
  try { getLibraryDb() } catch (e) { log.error('startup: the Bible and song library could not be opened', e) }
  createMainWindow()

  // Global, not per-window — works even if an output window's own
  // before-input-event listener (attachOperatorShortcuts) somehow doesn't
  // catch it, e.g. a display-detection edge case fullscreens Stage or
  // Projection over the operator's own screen. A guaranteed way back to
  // BORN without force-quitting the whole app.
  globalShortcut.register('CommandOrControl+Alt+Shift+W', () => {
    log.info('global shortcut: closing output windows')
    if (projectionWindow && !projectionWindow.isDestroyed()) projectionWindow.close()
    if (stageWindow && !stageWindow.isDestroyed()) stageWindow.close()
  })

  // Auto-start indexer so sermons are available immediately on first launch
  mainWindow!.webContents.once('did-finish-load', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      log.info('auto-starting indexer after window load')
      startIndexer(mainWindow)
    }
    // Quietly check whether a newer BORN build is out.
    setTimeout(() => {
      checkForUpdate().then((info) => {
        if (info.hasUpdate && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('app:update-available', info)
        }
      })
    }, 4000)
  })

  // React to monitors being plugged / unplugged / rearranged mid-session.
  screen.on('display-added', () => onDisplayLayoutChanged('display-added'))
  screen.on('display-removed', () => onDisplayLayoutChanged('display-removed'))
  screen.on('display-metrics-changed', () => onDisplayLayoutChanged('display-metrics-changed'))

  startWebRemote(
    (cmd) => {
      if (!mainWindow || mainWindow.isDestroyed()) return
      if (cmd.action === 'prev' || cmd.action === 'next') {
        mainWindow.webContents.send('queue:navigate', cmd.action)
      } else if (cmd.action === 'blank') {
        setProjectionBlank(true)
      } else if (cmd.action === 'unblank') {
        setProjectionBlank(false)
      } else if (cmd.action === 'project' && cmd.id !== undefined) {
        mainWindow.webContents.send('webremote:project', cmd.id)
      } else if (cmd.action === 'project-at' && cmd.id !== undefined) {
        mainWindow.webContents.send('webremote:project-at', { id: cmd.id, slide: cmd.slide ?? 0 })
      } else if (cmd.action === 'reorder' && cmd.id !== undefined && cmd.toId !== undefined) {
        mainWindow.webContents.send('webremote:reorder', { id: cmd.id, toId: cmd.toId })
      } else if (cmd.action === 'remove' && cmd.id !== undefined) {
        mainWindow.webContents.send('webremote:remove', cmd.id)
      } else if (cmd.action === 'clear-recent-songs') {
        clearRecentSongs()
      } else if (cmd.action === 'update-song-key' && cmd.songId !== undefined) {
        applyUpdateSongKey(cmd.songId, cmd.key ?? null)
      } else if (cmd.action === 'clear-recent-sermons') {
        updateSettings({ recentQuotes: [] })
      } else if (cmd.action === 'queue-sermon' && cmd.quote) {
        mainWindow.webContents.send('webremote:queue-sermon', { quote: cmd.quote, contributor: cmd.contributor })
      } else if (cmd.action === 'project-sermon' && cmd.quote) {
        mainWindow.webContents.send('webremote:project-sermon', {
          quote: cmd.quote,
          query: cmd.query ?? '',
          slideIndex: cmd.slide
        })
      } else if (cmd.action === 'queue-bible' && cmd.reference) {
        mainWindow.webContents.send('webremote:queue-bible', {
          reference: cmd.reference,
          translation: cmd.translation ?? 'KJV',
          contributor: cmd.contributor
        })
      } else if (cmd.action === 'project-bible' && cmd.reference) {
        mainWindow.webContents.send('webremote:project-bible', {
          reference: cmd.reference,
          translation: cmd.translation ?? 'KJV'
        })
      } else if (cmd.action === 'queue-song' && cmd.songId !== undefined) {
        mainWindow.webContents.send('webremote:queue-song', { songId: cmd.songId, contributor: cmd.contributor })
      } else if (cmd.action === 'project-song' && cmd.songId !== undefined) {
        mainWindow.webContents.send('webremote:project-song', { songId: cmd.songId, slide: cmd.slide ?? 0 })
      } else if (cmd.action === 'new-service') {
        mainWindow.webContents.send('webremote:new-service')
      } else if (cmd.action === 'save-queue' && cmd.name) {
        // the phone asks before replacing a saved service of that name (onExisting 'ask'); a call that does not say keeps replacing it
        const taken = (fileName: string): boolean => existsSync(join(REMOTE_SAVE_DIR(), `${fileName}.born`))
        if (cmd.onExisting === 'ask' && taken(safeServiceFileName(cmd.name))) return Promise.resolve({ ok: false, exists: true })
        const name = cmd.onExisting === 'keep-both' && taken(safeServiceFileName(cmd.name)) ? freeServiceName(cmd.name, taken) : cmd.name
        return saveQueueFromRemote(mainWindow, name).then((r) => ({ ...r, name }))
      } else if ((cmd.action === 'open-service' || cmd.action === 'import-service') && !isOpenableFromRemote(cmd.path, getSettings().recentServices, REMOTE_SAVE_DIR())) {
        log.warn('remote: refused to open a service file that is not in the recent list or the remote save folder')
      } else if (cmd.action === 'open-service' && cmd.path) {
        const data = openServiceFile(cmd.path)
        if (data) mainWindow.webContents.send('webremote:open-service', data)
      } else if (cmd.action === 'import-service' && cmd.path) {
        const data = openServiceFile(cmd.path)
        if (data) {
          mainWindow.webContents.send('webremote:import-service', {
            items: data,
            label: basename(cmd.path).replace(/\.(born|bpservice)$/, '')
          })
        }
      } else if (cmd.action === 'queue-batch' && cmd.items && cmd.contributor) {
        mainWindow.webContents.send('webremote:queue-batch', {
          items: cmd.items,
          contributor: cmd.contributor
        })
      }
    },
    {
      sermons: (query, dateCode) => searchSermonsForRemote(query, dateCode),
      bible: (query, scope) => searchBibleForRemote(query, scope),
      songs: (query) => Promise.resolve(searchSongs(query)),
      song: (id) => Promise.resolve(getSong(id)),
      bibleBooks: () => Promise.resolve(bibleBooksForRemote()),
      bibleChapter: (bookNum, chapter) => bibleChapterForRemote(bookNum, chapter),
      recentSongs: () => Promise.resolve(recentSongSummaries()),
      recentKeys: () => Promise.resolve(getSettingsSafe().recentKeys ?? []),
      recentServices: () =>
        Promise.resolve(
          (getSettingsSafe().recentServices ?? [])
            .filter((p) => existsSync(p))
            .map((p) => ({ path: p, name: basename(p).replace(/\.(born|bpservice)$/, ''), mtimeMs: statSync(p).mtimeMs }))
        ),
      // neither the online list nor the bundled one could be read: an error the phone says, not an empty list
      sermonSeries: async () => {
        const online = await fetchAllSeries()
        if (online.length > 0) return online
        const bundled = loadBundledSeries()
        if (bundled.length === 0 && bundledSeriesUnreadable()) throw new Error('The sermon series could not be read.')
        return bundled
      },
      sermonsByIds: (ids) => Promise.resolve(getSermonsByIdsFor(ids)),
      // Same one-paragraph-per-slide split as the search results above — a
      // browsed or recently-used quote can span several numbered paragraphs
      // just as easily as a search hit can.
      sermonParagraphs: (sermonId) =>
        getSermonParagraphsFor(sermonId, 'en').then((rows) =>
          (rows as Quote[]).map((r) => ({ ...r, slides: quoteToItem(r).slides }))
        ),
      recentSermons: () =>
        Promise.resolve(
          (getSettingsSafe().recentQuotes ?? []).map((r) => ({ ...r, slides: quoteToItem(r).slides }))
        ),
      onThisDay: () => {
        try {
          const now = new Date()
          return Promise.resolve(getOnThisDay(getDb(), now.getMonth() + 1, now.getDate()))
        } catch {
          return Promise.resolve([])
        }
      }
    },
    () => {
      startMdns(REMOTE_PORT, usableNetworkAddresses())
      // A network joining or leaving after launch (Wi-Fi connected late, cable
      // unplugged) changes which adapters should answer mDNS.
      setInterval(() => refreshMdns(REMOTE_PORT, usableNetworkAddresses()), 30_000).unref()
    }
  )

  app.on('activate', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createMainWindow()
    }
  })
})

// A second launch attempt quits itself (see the single-instance-lock guard
// up top) and this fires on the ORIGINAL instance instead — bring its window
// forward, exactly like clicking the Dock icon, rather than leaving the
// operator staring at a launch that appeared to do nothing.
app.on('second-instance', () => {
  log.info('second-instance — focusing the existing window instead of starting a new copy')
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  } else {
    createMainWindow()
  }
})

// Quit (the menu, Cmd+Q, the Dock's or the taskbar's Quit) while something is on the screen asks first, as closing the operator window does.
// "Keep BORN open" is the default and the Esc answer, so Enter alone never takes the screens down.
app.on('before-quit', (e) => {
  if (!quitting && !quitWithoutAsking && projectionIsLive() && mainWindow && !mainWindow.isDestroyed()) {
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['Keep BORN open', 'Quit and take the screens down'],
      defaultId: 0,
      cancelId: 0,
      message: 'Something is on the screen.',
      detail: 'Quitting BORN takes the congregation screen and the stage monitor down.'
    })
    if (choice === 0) {
      e.preventDefault()
      return
    }
  }
  quitting = true // a quit the operator chose (the menu, Cmd+Q) is not asked again by the window's close
  stopMdns()
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  log.info('all windows closed — shutting down')
  closeDb()
  closeLibraryDb()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Catch unhandled promise rejections in the main process
// A failure the app did not expect is logged and said to the operator (at most once a minute), not only logged. The app keeps running, as before:
// stopping mid-service would take the screens down.
let lastFaultNotice = 0
function sayUnexpectedFault(): void {
  const t = Date.now()
  if (t - lastFaultNotice < 60_000) return
  lastFaultNotice = t
  try {
    sendToMain('operator:notice', 'Something went wrong in the background. The screens were not changed. If something does not respond, restart BORN after the service.')
  } catch { /* nothing more to do */ }
}

process.on('unhandledRejection', (reason) => {
  log.error('unhandledRejection in main process', reason)
  sayUnexpectedFault()
})

process.on('uncaughtException', (err) => {
  log.error('uncaughtException in main process', err)
  sayUnexpectedFault()
})
