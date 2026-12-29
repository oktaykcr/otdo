const { app, BrowserWindow, ipcMain, Notification, dialog, shell, nativeImage, Menu, powerMonitor, globalShortcut, screen } = require('electron')
const path = require('path')
const fs = require('fs')
const { startGoogleDriveConnect, cancelGoogleDriveConnect, closeOAuthServer } = require('./googleOAuth')

// electron-store for persistent settings
let Store
let store

async function loadStore() {
  Store = (await import('electron-store')).default
  store = new Store()
}

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged
const APP_NAME = 'OTDO'
const APP_COPYRIGHT = 'Copyright © 2026 Oktay Kocer'

// Internal Electron name (userData path, About menu text on some platforms).
// macOS menü çubuğu adı Info.plist'ten gelir; dev'de scripts/fix-electron-name.js bunu ayarlar.
app.setName(APP_NAME)

let mainWindow

// Errors from main and renderer go to <userData>/errors.txt (capped: rotated at 1 MB).
function logError(source, err) {
  try {
    const file = path.join(app.getPath('userData'), 'errors.txt')
    if (fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, `${file}.old`)
    const msg = err && err.stack ? err.stack : String(err)
    fs.appendFileSync(file, `[${new Date().toISOString()}] [${source}] v${app.getVersion()}\n${msg}\n\n`)
  } catch {
    // never throw from the logger
  }
}
process.on('uncaughtException', (e) => logError('main', e))
process.on('unhandledRejection', (e) => logError('main', e))
ipcMain.handle('log:error', (_e, msg) => logError('renderer', msg))
ipcMain.handle('log:read', () => {
  try {
    return fs.readFileSync(path.join(app.getPath('userData'), 'errors.txt'), 'utf-8').slice(-100_000)
  } catch {
    return ''
  }
})
ipcMain.handle('log:clear', () => fs.rmSync(path.join(app.getPath('userData'), 'errors.txt'), { force: true }))
ipcMain.handle('log:reveal', () => {
  const file = path.join(app.getPath('userData'), 'errors.txt')
  if (fs.existsSync(file)) shell.showItemInFolder(file)
  else shell.openPath(app.getPath('userData'))
})

function resolveAboutIconPath() {
  const candidates = [
    path.join(__dirname, '../build/icon.png'),
    path.join(__dirname, '../public/icon.png'),
    path.join(__dirname, '../build/icon.icns'),
  ]
  return candidates.find(p => fs.existsSync(p)) || undefined
}

function setupAboutPanel() {
  const iconPath = resolveAboutIconPath()
  app.setAboutPanelOptions({
    applicationName: APP_NAME,
    applicationVersion: app.getVersion(),
    version: app.getVersion(),
    copyright: APP_COPYRIGHT,
    credits: 'Simple Todo & Note App',
    ...(iconPath ? { iconPath } : {}),
  })
}

function createAppMenu() {
  const isMac = process.platform === 'darwin'

  const template = [
    ...(isMac
      ? [{
          label: APP_NAME,
          submenu: [
            { role: 'about', label: `About ${APP_NAME}` },
            { type: 'separator' },
            { role: 'services' },
            { type: 'separator' },
            { role: 'hide', label: `Hide ${APP_NAME}` },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit', label: `Quit ${APP_NAME}` },
          ],
        }]
      : []),
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac
          ? [
              { role: 'pasteAndMatchStyle' },
              { role: 'delete' },
              { role: 'selectAll' },
            ]
          : [
              { role: 'delete' },
              { type: 'separator' },
              { role: 'selectAll' },
            ]),
      ],
    },
    {
      label: 'View',
      submenu: [
        ...(isDev
          ? [
              { role: 'reload' },
              { role: 'forceReload' },
              { role: 'toggleDevTools' },
              { type: 'separator' },
            ]
          : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [
              { type: 'separator' },
              { role: 'front' },
            ]
          : [{ role: 'close' }]),
      ],
    },
  ]

  if (!isMac) {
    template.unshift({
      label: 'File',
      submenu: [{ role: 'quit', label: `Quit ${APP_NAME}` }],
    })
    template.push({
      label: 'Help',
      submenu: [
        {
          label: `About ${APP_NAME}`,
          click: () => app.showAboutPanel(),
        },
      ],
    })
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function resolveAppIcons() {
  const buildDir = path.join(__dirname, '../build')
  const publicDir = path.join(__dirname, '../public')
  const pngCandidates = [
    path.join(buildDir, 'icon.png'),
    path.join(publicDir, 'icon.png'),
  ]
  const icnsPath = path.join(buildDir, 'icon.icns')

  let png = null
  for (const candidate of pngCandidates) {
    if (fs.existsSync(candidate)) {
      png = nativeImage.createFromPath(candidate)
      if (png && !png.isEmpty()) break
      png = null
    }
  }

  const icns = fs.existsSync(icnsPath) ? nativeImage.createFromPath(icnsPath) : null

  const pngOk = png && !png.isEmpty()
  const icnsOk = icns && !icns.isEmpty()

  return {
    window: icnsOk ? icns : (pngOk ? png : null),
    dock: pngOk ? png : (icnsOk ? icns : null),
  }
}

// Only web/mail links may leave the app; blocks file:// and custom-protocol launches.
function isSafeExternalUrl(url) {
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

// Window color until the page paints: each theme's --c-primary in src/index.css.
const THEME_BG = {
  dark: '#0F172A',
  graphite: '#141416',
  ocean: '#07191F',
  forest: '#10170F',
  plum: '#1A1020',
  ember: '#1B1310',
}

function createWindow() {
  const isMac = process.platform === 'darwin'
  const icons = resolveAppIcons()

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: APP_NAME,
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 16, y: 19 } : undefined,
    backgroundColor: THEME_BG[store?.get('settings')?.theme] || THEME_BG.dark,
    ...(icons.window ? { icon: icons.window } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  hardenWebContents(mainWindow.webContents)
  // A reload or crashed renderer drops requests already sent to it: send them again once it is ready.
  const requeueQuick = () => {
    if (quickRendererReady) logError('quick', 'Main renderer not ready (reload or crash)')
    quickRendererReady = false
    for (const p of quickPending.values()) p.sent = false
  }
  // Not did-start-loading: it also fires on in-app (hash) navigation, which never calls ready() again.
  mainWindow.webContents.on('did-start-navigation', (_e, _url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) requeueQuick()
  })
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    logError('main', `Main renderer gone (${details.reason}); reloading`)
    requeueQuick()
    if (!isQuitting) mainWindow?.webContents.reload()
  })
  mainWindow.on('unresponsive', () => logError('main', 'Main window unresponsive'))
  // macOS: closing only hides the window so quick adds reach a live renderer without reloading it.
  mainWindow.on('close', (e) => {
    if (process.platform === 'darwin' && !isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    quickRendererReady = false
    // The quick-add bubble would otherwise keep the app alive on Windows/Linux.
    if (process.platform !== 'darwin') app.quit()
  })

  loadRenderer(mainWindow)
  if (isDev) mainWindow.webContents.openDevTools()
}

// Opens are counted so the most used note links come first.
function openExternal(url) {
  if (!isSafeExternalUrl(url)) return
  const opens = store.get('linkOpens') || {}
  opens[url] = { n: (opens[url]?.n || 0) + 1, last: Date.now() }
  store.set('linkOpens', opens)
  shell.openExternal(url)
}

// Windows must never show remote pages: they would get window.api (fs access) via preload.
function hardenWebContents(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    openExternal(url)
    return { action: 'deny' }
  })
  wc.on('will-navigate', (e, url) => {
    const appUrl = isDev ? 'http://localhost:5173' : require('url').pathToFileURL(path.join(__dirname, '../dist/index.html')).href
    if (!url.startsWith(appUrl)) {
      e.preventDefault()
      openExternal(url)
    }
  })
}

function loadRenderer(win, hash = '') {
  if (isDev) win.loadURL(`http://localhost:5173/${hash ? `#${hash}` : ''}`)
  else win.loadFile(path.join(__dirname, '../dist/index.html'), hash ? { hash } : undefined)
}

// ─── Quick add: floating bubble + global shortcut ─────────────────────────
// Two fixed-size windows: resizing a transparent window on macOS leaves an opaque background.
const QUICK_BUBBLE = 56
const QUICK_PANEL = { width: 380, height: 240 }
let bubbleWindow = null
let panelWindow = null
let quickConfig = { bubble: false, shortcut: '' }
let quickRendererReady = false
const quickPending = new Map() // request id -> { msg, sent, resolve }
let isQuitting = false

function clampToWorkArea(x, y, w, h) {
  const { workArea: wa } = screen.getDisplayMatching({ x, y, width: w, height: h })
  return {
    x: Math.round(Math.min(Math.max(x, wa.x), wa.x + wa.width - w)),
    y: Math.round(Math.min(Math.max(y, wa.y), wa.y + wa.height - h)),
  }
}

function bubblePosition() {
  const saved = store.get('quickBubblePos')
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
    return clampToWorkArea(saved.x, saved.y, QUICK_BUBBLE, QUICK_BUBBLE)
  }
  const { workArea: wa } = screen.getPrimaryDisplay()
  return { x: wa.x + wa.width - QUICK_BUBBLE - 24, y: wa.y + wa.height - QUICK_BUBBLE - 120 }
}

function createFloatingWindow(bounds, hash, extra = {}) {
  const win = new BrowserWindow({
    ...bounds,
    ...extra,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  // visibleOnFullScreen flips the macOS process type and can leave the Dock icon hidden.
  restoreDockIcon()
  win.on('closed', restoreDockIcon)
  hardenWebContents(win.webContents)
  loadRenderer(win, hash)
  return win
}

function restoreDockIcon() {
  if (process.platform === 'darwin') app.dock?.show()
}

function showBubble() {
  if (bubbleWindow) return
  const { x, y } = bubblePosition()
  bubbleWindow = createFloatingWindow({ x, y, width: QUICK_BUBBLE, height: QUICK_BUBBLE }, '/quick/bubble')
  bubbleWindow.once('ready-to-show', () => bubbleWindow?.showInactive())
  bubbleWindow.on('closed', () => { bubbleWindow = null })
}

function panelBounds() {
  const { width, height } = QUICK_PANEL
  let x, y
  if (bubbleWindow) {
    const [bx, by] = bubbleWindow.getPosition()
    x = bx + QUICK_BUBBLE - width
    y = by - height - 8
    const { workArea } = screen.getDisplayMatching({ x: bx, y: by, width: QUICK_BUBBLE, height: QUICK_BUBBLE })
    if (y < workArea.y) y = by + QUICK_BUBBLE + 8
  } else {
    const { workArea: wa } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    x = wa.x + (wa.width - width) / 2
    y = wa.y + wa.height * 0.25
  }
  return { ...clampToWorkArea(x, y, width, height), width, height }
}

// macOS: the panel is a non-activating NSPanel, so it takes the keyboard without activating OTDO
// (activating would raise the main window or switch to its Space).
function focusPanel() {
  if (process.platform !== 'darwin') app.focus({ steal: true })
  panelWindow.show()
  panelWindow.focus()
  panelWindow.webContents.send('quick:mode', 'panel')
}

function openQuickPanel() {
  if (panelWindow?.isVisible() && panelWindow.isFocused()) {
    panelWindow.hide()
    return
  }
  if (!panelWindow) {
    panelWindow = createFloatingWindow(panelBounds(), '/quick/panel', process.platform === 'darwin' ? { type: 'panel' } : {})
    panelWindow.on('blur', () => panelWindow?.hide())
    panelWindow.on('closed', () => { panelWindow = null })
    panelWindow.once('ready-to-show', focusPanel)
    return
  }
  const { x, y } = panelBounds()
  panelWindow.setPosition(x, y)
  focusPanel()
}

function showMainWindow() {
  if (!mainWindow) createWindow()
  else {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
  if (process.platform === 'darwin') app.focus({ steal: true })
}

function hideBubbleSetting() {
  store.set('settings', { ...(store.get('settings') || {}), quickBubbleEnabled: false })
  applyQuickConfig({ ...quickConfig, bubble: false })
  mainWindow?.webContents.send('quick:bubbleDisabled')
}

function applyQuickConfig(cfg = {}) {
  quickConfig = {
    bubble: !!cfg.bubble,
    shortcut: typeof cfg.shortcut === 'string' ? cfg.shortcut.trim() : '',
  }
  globalShortcut.unregisterAll()
  let shortcutOk = true
  if (quickConfig.shortcut) {
    try {
      shortcutOk = globalShortcut.register(quickConfig.shortcut, openQuickPanel)
    } catch {
      shortcutOk = false
    }
  }
  if (quickConfig.bubble) showBubble()
  else bubbleWindow?.destroy()
  return shortcutOk ? { ok: true } : { ok: false, error: 'Shortcut is invalid or used by another app' }
}

// Quick requests are answered by the main window's stores; hold them until its renderer is ready.
function requestMain(type, payload) {
  return new Promise(resolve => {
    const id = crypto.randomUUID()
    const started = Date.now()
    logError('quick', `${type}: received (mainWindow ${mainWindow ? 'exists' : 'missing'}, ready ${quickRendererReady})`)
    const timer = setTimeout(() => {
      quickPending.delete(id)
      logError('quick', `${type}: OTDO did not respond (mainWindow ${mainWindow ? 'exists' : 'missing'}, ready ${quickRendererReady})`)
      resolve({ ok: false, error: 'OTDO did not respond' })
    }, 20000)
    quickPending.set(id, { msg: { id, type, payload }, sent: false, resolve: r => {
      clearTimeout(timer)
      logError('quick', `${type}: ${r?.ok ? 'ok' : 'failed'} in ${Date.now() - started} ms`)
      resolve(r)
    } })
    if (!mainWindow) createWindow()
    flushQuickRequests()
  })
}

function flushQuickRequests() {
  if (!mainWindow || !quickRendererReady) return
  for (const p of quickPending.values()) {
    if (p.sent) continue
    p.sent = true
    mainWindow.webContents.send('quick:request', p.msg)
  }
}

ipcMain.handle('quick:configure', (_e, cfg) => applyQuickConfig(cfg))
ipcMain.handle('quick:open', () => openQuickPanel())
ipcMain.handle('quick:close', () => panelWindow?.hide())
ipcMain.handle('quick:openMain', () => {
  panelWindow?.hide()
  showMainWindow()
})
ipcMain.handle('quick:menu', () => {
  Menu.buildFromTemplate([
    { label: 'Open OTDO', click: showMainWindow },
    { label: 'Add todo / note…', click: openQuickPanel },
    { type: 'separator' },
    { label: 'Hide floating icon', click: hideBubbleSetting },
    { label: 'Quit OTDO', click: () => app.quit() },
  ]).popup({ window: bubbleWindow || undefined })
})
ipcMain.on('quick:moveTo', (_e, x, y) => {
  if (bubbleWindow && Number.isFinite(x) && Number.isFinite(y)) {
    bubbleWindow.setPosition(Math.round(x), Math.round(y))
  }
})
ipcMain.handle('quick:dragEnd', () => {
  if (!bubbleWindow) return
  const [x, y] = bubbleWindow.getPosition()
  store.set('quickBubblePos', clampToWorkArea(x, y, QUICK_BUBBLE, QUICK_BUBBLE))
})
ipcMain.handle('quick:rendererReady', () => {
  quickRendererReady = true
  flushQuickRequests()
})
ipcMain.on('quick:response', (e, id, result) => {
  if (e.sender !== mainWindow?.webContents) return
  const p = quickPending.get(id)
  if (!p) return
  quickPending.delete(id)
  if (!result?.ok) logError('quick', `${p.msg.type}: ${result?.stack || result?.error || 'no result'}`)
  p.resolve(result && typeof result === 'object' ? result : { ok: false })
})
ipcMain.handle('quick:submit', (_e, payload) => {
  const kind = payload?.kind === 'note' ? 'note' : 'todo'
  const text = typeof payload?.text === 'string' ? payload.text.trim().slice(0, 5000) : ''
  const priority = ['high', 'medium', 'low'].includes(payload?.priority) ? payload.priority : 'medium'
  if (!text) return { ok: false, error: 'Empty' }
  return requestMain('add', { kind, text, priority })
})
ipcMain.handle('quick:today', () => requestMain('today'))
ipcMain.handle('quick:links', () => requestMain('links'))
ipcMain.handle('quick:setStatus', (_e, id, status) => {
  if (typeof id !== 'string' || !['pending', 'in-progress', 'done', 'cancelled'].includes(status)) {
    return { ok: false, error: 'Invalid status' }
  }
  return requestMain('setStatus', { id, status })
})

app.whenReady().then(async () => {
  await loadStore()
  setupAboutPanel()
  createAppMenu()

  if (process.platform === 'darwin') {
    const { dock } = resolveAppIcons()
    if (dock) {
      try {
        app.dock.setIcon(dock)
      } catch {
        // PNG fallback is handled in resolveAppIcons
      }
    }
  }

  createWindow()

  app.on('activate', () => showMainWindow())

  // Sleep / App Nap can make setTimeout fire early or drift. Re-arm from wall clock.
  powerMonitor.on('resume', () => recalibrateAllReminders('resume'))
  powerMonitor.on('unlock-screen', () => recalibrateAllReminders('unlock'))
  app.on('browser-window-focus', () => recalibrateAllReminders('focus'))
})

app.on('before-quit', () => { isQuitting = true })
app.on('will-quit', () => globalShortcut.unregisterAll())

app.on('window-all-closed', () => {
  closeOAuthServer()
  if (process.platform !== 'darwin') app.quit()
})

// ─── IPC: Slack (main process: Slack's Web API rejects browser CORS requests) ──
ipcMain.handle('slack:listTodos', async (_e, token, cursor) => {
  const body = new URLSearchParams({ status: 'pending', sort_by: 'date_created', sort_direction: 'desc', limit: '50' })
  if (cursor) body.set('cursor', cursor)
  try {
    const res = await fetch('https://slack.com/api/todos.list', { method: 'POST', headers: { Authorization: `Bearer ${String(token).trim()}` }, body })
    return await res.json()
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

// ─── IPC: electron-store ───────────────────────────────────────────────────
ipcMain.handle('store:get', (_e, key) => store.get(key))
ipcMain.handle('store:set', (_e, key, value) => store.set(key, value))
ipcMain.handle('store:delete', (_e, key) => store.delete(key))
ipcMain.handle('store:getAll', () => store.store)

// ─── IPC: File System ─────────────────────────────────────────────────────
ipcMain.handle('fs:readFile', async (_e, filePath, opts = {}) => {
  try {
    return { ok: true, data: fs.readFileSync(filePath, opts?.encoding === 'base64' ? 'base64' : 'utf-8') }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('fs:writeFile', async (_e, filePath, content, opts = {}) => {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    if (opts?.encoding === 'base64') {
      fs.writeFileSync(filePath, Buffer.from(content, 'base64'))
    } else {
      fs.writeFileSync(filePath, content, 'utf-8')
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('fs:deleteFile', async (_e, filePath) => {
  try {
    fs.unlinkSync(filePath)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('fs:listDir', async (_e, dirPath) => {
  try {
    if (!fs.existsSync(dirPath)) return { ok: true, data: [] }
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    return {
      ok: true,
      data: entries.map(e => ({
        name: e.name,
        isDir: e.isDirectory(),
        path: path.join(dirPath, e.name),
      })),
    }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('fs:mkdir', async (_e, dirPath) => {
  try {
    fs.mkdirSync(dirPath, { recursive: true })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

// Non-recursive on purpose: fails if the folder still holds user files.
ipcMain.handle('fs:rmdir', async (_e, dirPath) => {
  try {
    const ds = path.join(dirPath, '.DS_Store')
    if (fs.existsSync(ds)) fs.unlinkSync(ds)
    fs.rmdirSync(dirPath)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

ipcMain.handle('fs:exists', async (_e, filePath) => {
  return fs.existsSync(filePath)
})

ipcMain.handle('fs:rename', async (_e, oldPath, newPath) => {
  try {
    // rename replaces an existing file without asking; same inode = only the letter case changes.
    const target = fs.statSync(newPath, { throwIfNoEntry: false })
    if (target && target.ino !== fs.statSync(oldPath).ino) {
      return { ok: false, error: `"${path.basename(newPath)}" already exists there` }
    }
    fs.renameSync(oldPath, newPath)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message }
  }
})

// ─── IPC: Dialog ──────────────────────────────────────────────────────────
ipcMain.handle('dialog:openDirectory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('dialog:openFile', async (_e, opts) => {
  const result = await dialog.showOpenDialog(mainWindow, { ...opts, properties: ['openFile'] })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('dialog:saveFile', async (_e, opts) => {
  const result = await dialog.showSaveDialog(mainWindow, opts)
  return result.canceled ? null : result.filePath
})

// ─── IPC: Notifications ────────────────────────────────────────────────────
const { showReminderNotification, previewReminderSound } = require('./reminderNotify')

function getReminderSoundFromSettings() {
  const settings = store?.get('settings') || {}
  return settings.reminderSound || 'Ping'
}

ipcMain.handle('notify', (_e, title, body) => {
  showReminderNotification({
    title,
    body,
    subtitle: 'OTDO',
    sound: getReminderSoundFromSettings(),
    resolveAppIcons,
    mainWindow,
  })
})

ipcMain.handle('reminder:previewSound', (_e, sound) => previewReminderSound(sound))

const { computeNextReminderDate } = require('./reminderSchedule')
const { sendTelegramMessage } = require('./telegramSend')
const { buildTelegramTextFromScheduleConfig, buildNotificationFromScheduleConfig } = require('./reminderMessages')

// ─── IPC: Reminders ────────────────────────────────────────────────────────
const activeReminders = new Map()
const reminderMeta = new Map()
const reminderGenerations = new Map()
const firingReminders = new Set()
const lastTelegramSentAt = new Map()
const lastInAppNotificationAt = new Map()
const TELEGRAM_DEDUP_MS = 55_000
const IN_APP_DEDUP_MS = 55_000
const MIN_REMINDER_DELAY_MS = 1_000
// setTimeout delay is a 32-bit signed int; longer waits must be chained.
const MAX_TIMEOUT_MS = 2_147_483_647
// Ignore coalesced/App Nap wake-ups that fire before the wall-clock schedule.
const EARLY_SKEW_MS = 2_000

function pushInAppNotification(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('notification:push', payload)
  }
}

function pushReminderExpired(id, config) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('reminder:expired', {
      id,
      scope: config.scope || 'todo',
      noteId: config.noteId || null,
    })
  }
}

function nextReminderGeneration(id) {
  const gen = (reminderGenerations.get(id) || 0) + 1
  reminderGenerations.set(id, gen)
  return gen
}

function clearReminderTimeout(id) {
  if (activeReminders.has(id)) {
    clearTimeout(activeReminders.get(id))
    activeReminders.delete(id)
  }
}

function cancelReminderTimer(id) {
  clearReminderTimeout(id)
  reminderMeta.delete(id)
  reminderGenerations.delete(id)
  lastTelegramSentAt.delete(id)
  lastInAppNotificationAt.delete(id)
}

function armTimer(id, config, nextFireAt) {
  clearReminderTimeout(id)
  const remaining = nextFireAt.getTime() - Date.now()
  const delay = Math.max(MIN_REMINDER_DELAY_MS, Math.min(MAX_TIMEOUT_MS, remaining))
  const gen = nextReminderGeneration(id)
  const timeout = setTimeout(() => { runReminder(id, config, gen) }, delay)
  activeReminders.set(id, timeout)
  reminderMeta.set(id, { config, nextFireAt })
  return true
}

function scheduleNextFire(id, config) {
  const { type, time, dayOfWeek, at } = config
  const next = computeNextReminderDate(type, time, dayOfWeek, new Date(), at)
  if (!next) {
    if (type === 'once') pushReminderExpired(id, config)
    return false
  }
  return armTimer(id, config, next)
}

function recalibrateAllReminders(reason = 'recalibrate') {
  for (const [id, meta] of [...reminderMeta.entries()]) {
    if (firingReminders.has(id)) continue
    const { config, nextFireAt } = meta
    if (!(nextFireAt instanceof Date) || Number.isNaN(nextFireAt.getTime())) {
      scheduleNextFire(id, config)
      continue
    }

    const remaining = nextFireAt.getTime() - Date.now()
    if (remaining > EARLY_SKEW_MS) {
      // Re-arm from wall clock so sleep/App Nap cannot leave a bogus timeout.
      armTimer(id, config, nextFireAt)
      continue
    }

    // Due (or overdue while backgrounded): fire once, then recurring reschedule.
    const gen = nextReminderGeneration(id)
    clearReminderTimeout(id)
    reminderMeta.set(id, { config, nextFireAt })
    console.info(`[reminder] Firing due reminder on ${reason}: ${id}`)
    void runReminder(id, config, gen)
  }
}

async function runReminder(id, config, gen) {
  // Stale callback: reminder was cancelled/rescheduled after this timer was queued.
  // Must not touch activeReminders — otherwise we orphan the newer timer
  // (delete without clearTimeout) and it fires again → duplicate notifications.
  if (reminderGenerations.get(id) !== gen) return

  const scheduledAt = reminderMeta.get(id)?.nextFireAt
  if (scheduledAt instanceof Date && !Number.isNaN(scheduledAt.getTime())) {
    const remaining = scheduledAt.getTime() - Date.now()
    if (remaining > EARLY_SKEW_MS) {
      // Timer woke early (common after App Nap / coming back to foreground).
      console.warn(
        `[reminder] Early wake for ${id}, re-arming (${Math.round(remaining / 1000)}s left)`
      )
      armTimer(id, config, scheduledAt)
      return
    }
  }

  if (firingReminders.has(id)) return
  firingReminders.add(id)

  try {
    if (reminderGenerations.get(id) === gen && activeReminders.has(id)) {
      activeReminders.delete(id)
    }

    const isOnce = config.type === 'once'
    const stillCurrent = reminderGenerations.get(id) === gen

    // Only the current generation may reschedule. A concurrent note sync may have
    // already installed a newer timer — leave it alone.
    if (stillCurrent) {
      if (!isOnce) {
        scheduleNextFire(id, config)
      } else {
        reminderMeta.delete(id)
        reminderGenerations.delete(id)
      }
    }

    const { telegramConfig } = config
    const { notificationTitle, notificationSubtitle, notificationBody } =
      buildNotificationFromScheduleConfig(config)

    const now = Date.now()
    const lastInApp = lastInAppNotificationAt.get(id) || 0
    const shouldNotify = now - lastInApp >= IN_APP_DEDUP_MS

    if (shouldNotify) {
      lastInAppNotificationAt.set(id, now)

      showReminderNotification({
        title: notificationTitle,
        body: notificationBody,
        subtitle: notificationSubtitle,
        sound: getReminderSoundFromSettings(),
        resolveAppIcons,
        mainWindow,
      })

      pushInAppNotification({
        type: 'reminder',
        todoId: config.scope === 'note' ? null : id,
        noteId: config.noteId || null,
        title: notificationTitle,
        subtitle: notificationSubtitle,
        body: notificationBody,
      })
    } else {
      console.warn(`[reminder] Skipped duplicate in-app notification for ${id}`)
    }

    if (telegramConfig?.enabled && telegramConfig.botToken && telegramConfig.chatId) {
      const lastSent = lastTelegramSentAt.get(id) || 0
      if (now - lastSent >= TELEGRAM_DEDUP_MS) {
        const telegramText = buildTelegramTextFromScheduleConfig(config)
        if (telegramText.trim()) {
          try {
            await sendTelegramMessage(
              telegramConfig.botToken,
              telegramConfig.chatId,
              telegramText
            )
            lastTelegramSentAt.set(id, now)
          } catch (err) {
            console.error('[reminder] Telegram failed:', err.message)
          }
        }
      } else {
        console.warn(`[reminder] Skipped duplicate Telegram for ${id}`)
      }
    }

    if (isOnce && stillCurrent) pushReminderExpired(id, config)
  } finally {
    firingReminders.delete(id)
  }
}

function scheduleReminder(id, config) {
  clearReminderTimeout(id)
  reminderMeta.delete(id)
  scheduleNextFire(id, config)
}

ipcMain.handle('reminder:schedule', (_e, id, config) => {
  scheduleReminder(id, config)
  return { ok: true }
})

ipcMain.handle('reminder:cancel', (_e, id) => {
  cancelReminderTimer(id)
  return { ok: true }
})

ipcMain.handle('reminder:list', () => {
  return Array.from(reminderMeta.entries()).map(([id, { config, nextFireAt }]) => ({
    id,
    scope: config.scope || 'todo',
    noteId: config.noteId || null,
    todoTitle: config.noteTitle || config.todoTitle || config.notificationTitle || 'Untitled',
    type: config.type,
    time: config.time,
    at: config.at || null,
    dayOfWeek: config.dayOfWeek ?? null,
    nextFireAt: nextFireAt.toISOString(),
    telegramEnabled: !!config.telegramConfig?.enabled,
  }))
})

// ─── IPC: OAuth ─────────────────────────────────────────────────────────────
ipcMain.handle('oauth:googleDriveConnect', (_e, creds) => startGoogleDriveConnect(creds))
ipcMain.handle('oauth:googleDriveCancel', () => cancelGoogleDriveConnect())

// ─── IPC: Dock badge (macOS) ───────────────────────────────────────────────
ipcMain.handle('dock:setBadge', (_e, count) => {
  if (process.platform !== 'darwin' || !app.dock) return
  const n = Math.max(0, Number(count) || 0)
  app.dock.setBadge(n > 0 ? (n > 99 ? '99+' : String(n)) : '')
})

// ─── IPC: Shell ────────────────────────────────────────────────────────────
ipcMain.handle('shell:openExternal', (_e, url) => openExternal(url))
