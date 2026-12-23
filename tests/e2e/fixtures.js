// Shared UI-test fixtures: each test gets a fresh temp profile + notes folder and a running OTDO.
//   test.use({ seed: { notes: [...], todos: [...], settings: {...} } })
//   test('…', async ({ win, app, otdo }) => { … })
const { test: base, expect, _electron: electron } = require('@playwright/test')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { randomUUID } = require('crypto')

const iso = () => new Date().toISOString()

/** Day offset → ISO string at the given hour (local time). */
function day(offset, hour = 12) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

/** Todo record as todoStore keeps it. */
function todo(title, extra = {}) {
  return {
    id: randomUUID(), title, description: '', status: 'pending', priority: 'medium', tag: null,
    startDate: iso(), dueDate: null, cancelDate: null, completedAt: null, reminder: null,
    createdAt: iso(), updatedAt: iso(), ...extra,
  }
}

/** Note seed: { name, body, folder?, calendarDate?, pinned?, tags?, deletedAt?, id? } — body is the .md content. */
function note(name, body, extra = {}) {
  return { id: randomUUID(), name, body, ...extra }
}

/** Markdown line for a todo block linked to a todo record. */
const todoLine = (t, done = false) => `- [${done ? 'x' : ' '}] ${t.title} <!--todo:${t.id}-->`

function writeProfile(root, seed = {}) {
  const notesDir = path.join(root, 'notes')
  const userData = path.join(root, 'userData')
  fs.mkdirSync(notesDir, { recursive: true })
  fs.mkdirSync(userData, { recursive: true })
  const folders = {}
  const notes = (seed.notes || []).map((n, i) => {
    let dir = notesDir
    let folderId = null
    if (n.folder) {
      dir = path.join(notesDir, n.folder)
      fs.mkdirSync(dir, { recursive: true })
      folders[n.folder] ||= { id: randomUUID(), name: n.folder, parentId: null, createdAt: iso() }
      folderId = folders[n.folder].id
    }
    if (n.deletedAt) dir = path.join(notesDir, '.otdo-trash', n.id) // soft-deleted (see lib/noteTrash.js)
    fs.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, `${n.name}.md`)
    fs.writeFileSync(file, n.body)
    return {
      id: n.id, name: n.name, type: 'markdown', folderId, path: file, icon: n.calendarDate ? 'calendar' : null,
      tag: null, tags: n.tags || [], cloudSync: false, calendarDate: n.calendarDate || null, pinned: !!n.pinned,
      sortOrder: i, createdAt: iso(), updatedAt: iso(), ...(n.deletedAt ? { deletedAt: n.deletedAt } : {}),
    }
  })
  // Empty folders (notes can also create folders via their `folder` field).
  for (const name of seed.folders || []) {
    fs.mkdirSync(path.join(notesDir, name), { recursive: true })
    folders[name] ||= { id: randomUUID(), name, parentId: null, createdAt: iso() }
  }
  // Files on disk the app has no metadata for yet (picked up by the folder scan).
  for (const [rel, body] of Object.entries(seed.files || {})) {
    fs.mkdirSync(path.dirname(path.join(notesDir, rel)), { recursive: true })
    fs.writeFileSync(path.join(notesDir, rel), body)
  }
  const config = {
    settings: {
      notesPath: notesDir,
      quickBubbleEnabled: false,
      quickAddShortcut: '', // never grab the real ⌘⌥T while tests run
      reminderSound: 'none', // no afplay during tests
      ...seed.settings,
    },
    notesMeta: { folders: Object.values(folders), notes },
    todos: seed.todos || [],
    ...seed.store, // other electron-store keys: quickReminders, notifications, gamification…
  }
  fs.writeFileSync(path.join(userData, 'config.json'), JSON.stringify(config))
  return { notesDir, userData }
}

const test = base.extend({
  seed: [{}, { option: true }],

  otdo: async ({ seed }, use, testInfo) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'otdo-ui-'))
    const { notesDir, userData } = writeProfile(root, seed)
    const app = await electron.launch({
      args: [path.join(__dirname, 'launch.cjs')],
      env: { ...process.env, OTDO_TEST_USER_DATA: userData, NODE_ENV: 'production' },
    })
    const errors = []
    app.on('window', page => page.on('pageerror', e => errors.push(e)))
    const helpers = {
      app, root, notesDir, userData, errors,
      config: () => JSON.parse(fs.readFileSync(path.join(userData, 'config.json'), 'utf8')),
      todos: () => helpers.config().todos || [],
      read: rel => fs.readFileSync(path.isAbsolute(rel) ? rel : path.join(notesDir, rel), 'utf8'),
      files: (dir = notesDir) => fs.readdirSync(dir, { withFileTypes: true })
        .flatMap(e => e.isDirectory() ? helpers.files(path.join(dir, e.name)) : [path.relative(notesDir, path.join(dir, e.name))]),
      /** Window whose URL contains `hash` (e.g. '#/quick/panel'). */
      window: async hash => {
        await expect.poll(() => app.windows().some(w => w.url().includes(hash)), { timeout: 10_000 }).toBe(true)
        return app.windows().find(w => w.url().includes(hash))
      },
      /** Notifications the app tried to show (recorded by launch.cjs). */
      notifications: () => app.evaluate(() => global.__otdoNotifications),
      /** Path the next save/open file dialogs return (null = cancel). */
      dialogAnswer: file => app.evaluate((_e, f) => { global.__otdoDialog = f }, file),
      /** URLs the app asked the OS to open. */
      opened: () => app.evaluate(() => global.__otdoOpened),
      /** Labels of the last native popup menu (null if none was shown). */
      menu: () => app.evaluate(() => global.__otdoMenu?.items.map(i => i.label) ?? null),
      /** Click an item of the last native popup menu by label. */
      clickMenu: label => app.evaluate((_e, l) => { global.__otdoMenu.items.find(i => i.label === l).click() }, label),
      /** Call a BrowserWindow method on the main window, e.g. mainWindow('hide'), mainWindow('webContents.reload'). */
      mainWindow: (method, ...args) => app.evaluate(({ BrowserWindow }, [m, a]) => {
        // The main window is created first; a loading bubble/panel has an empty URL, so URLs can't tell them apart.
        const w = BrowserWindow.getAllWindows().reduce((x, y) => (x.id < y.id ? x : y))
        const parts = m.split('.')
        const owner = parts.slice(0, -1).reduce((o, k) => o[k], w)
        return owner[parts.at(-1)](...a)
      }, [method, args]),
    }
    await use(helpers)
    if (testInfo.status !== testInfo.expectedStatus) {
      for (const [i, w] of app.windows().entries()) {
        await w.screenshot({ path: testInfo.outputPath(`window-${i}.png`) }).catch(() => {})
      }
    }
    await app.close().catch(() => {})
    fs.rmSync(root, { recursive: true, force: true })
  },

  /** Main window, sized and ready (sidebar rendered). */
  win: async ({ otdo }, use) => {
    const isMain = w => w.url().startsWith('file:') && !w.url().includes('#/quick')
    await expect.poll(() => otdo.app.windows().some(isMain), { timeout: 15_000 }).toBe(true)
    const win = otdo.app.windows().find(isMain)
    await otdo.mainWindow('setContentSize', 1500, 900)
    await otdo.mainWindow('show')
    await win.locator('nav[aria-label="App sections"]').waitFor({ timeout: 15_000 })
    await use(win)
    expect(otdo.errors.map(String), 'uncaught renderer errors').toEqual([])
  },
})

// ---- page helpers --------------------------------------------------------------------------

/** Click a note in the sidebar by its exact name. */
async function openNote(win, name) {
  await win.locator('aside').getByText(name, { exact: true }).first().click()
  await expect(win.locator('[data-block-index]').first()).toBeVisible()
}

/** Values of every editor line, in display order. */
const lines = win => win.locator('[data-block-index] textarea').evaluateAll(els => els.map(e => e.value))

/** Row (`[data-block-index]`) whose textarea value is exactly `text`. */
async function row(win, text) {
  const rows = win.locator('[data-block-index]')
  const i = await rows.evaluateAll((els, t) => els.findIndex(e => e.querySelector('textarea')?.value === t), text)
  expect(i, `line "${text}" exists`).toBeGreaterThanOrEqual(0)
  return rows.nth(i)
}

/** Focus the line whose value is `text`, caret at [start, end] (default: end of line). */
async function focusLine(win, text, start = null, end = null) {
  // Focus with the caret at the end (where Block's focus effect puts it anyway) and wait until it stays there.
  const ok = await win.evaluate(async t => {
    const el = [...document.querySelectorAll('[data-block-index] textarea')].find(e => e.value === t)
    if (!el) return 'missing'
    const n = el.value.length
    const holds = () => document.activeElement === el && el.selectionStart === n && el.selectionEnd === n
    for (let i = 0; i < 60; i++) {
      if (document.activeElement !== el) el.focus()
      if (!holds()) el.setSelectionRange(n, n)
      await new Promise(r => setTimeout(r, 50))
      if (holds()) {
        await new Promise(r => setTimeout(r, 150))
        if (holds()) return true
      }
    }
    return 'focus did not stick'
  }, text)
  expect(ok, `line "${text}" focused`).toBe(true)
  if (start == null) return
  // Then select like a user: arrow to `start`, shift+arrow to `end`. Under load Block's focus effect can still
  // land late and collapse the selection to the end, so check it stays and redo it if not.
  const want = [start, end ?? start]
  const sel = () => win.evaluate(() => [document.activeElement.selectionStart, document.activeElement.selectionEnd])
  for (let attempt = 0; attempt < 5; attempt++) {
    await win.keyboard.press('Meta+ArrowRight') // end of line
    for (let i = 0; i < text.length - start; i++) await win.keyboard.press('ArrowLeft')
    for (let i = start; i < want[1]; i++) await win.keyboard.press('Shift+ArrowRight')
    await win.waitForTimeout(250)
    if (JSON.stringify(await sel()) === JSON.stringify(want)) return
  }
  expect(await sel(), `selection in "${text}"`).toEqual(want)
}

/** Drag `src` onto `dst` with synthetic HTML5 drag events; `yFrac` picks the drop height (0 top … 1 bottom). */
async function dragTo(src, dst, yFrac = 0.5) {
  const target = await dst.elementHandle()
  await src.evaluate(async (el, [t, frac]) => {
    const dt = new DataTransfer()
    el.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }))
    const r = t.getBoundingClientRect()
    const at = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 10, clientY: r.top + r.height * frac }
    t.dispatchEvent(new DragEvent('dragover', at))
    await new Promise(res => setTimeout(res, 50)) // let React store the drop hint before the drop reads it
    t.dispatchEvent(new DragEvent('drop', at))
    el.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }))
  }, [target, yFrac])
}

/** ⌘S and wait for the file to change. */
async function save(win) {
  await win.keyboard.press('Meta+s')
  await win.waitForTimeout(600)
}

module.exports = { test, expect, day, todo, note, todoLine, openNote, lines, row, focusLine, save, dragTo }
