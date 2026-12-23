const { test, expect } = require('./fixtures')

// Quick-add panel opened from the floating bubble, with the main window hidden like in real use.
test.use({ seed: { settings: { quickBubbleEnabled: true } } })

async function openPanel(otdo) {
  await otdo.mainWindow('close') // only hides on macOS
  const bubble = await otdo.window('#/quick/bubble')
  await bubble.getByRole('button').click()
  return otdo.window('#/quick/panel')
}

test('adds a todo when today\'s note does not exist yet', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  await panel.locator('textarea').fill('Buy milk')
  await panel.locator('textarea').press('Enter')
  await expect.poll(() => otdo.todos().map(t => t.title)).toEqual(['Buy milk'])
  const today = otdo.files().find(f => f.startsWith('calendar/'))
  expect(today).toBeTruthy()
  await expect.poll(() => otdo.read(today)).toMatch(/^- \[ \] Buy milk <!--todo:[\w-]+-->\n$/)
})

test('natural dates and recurrence are parsed', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  expect((await panel.evaluate(() => window.api.quickAdd.submit({ kind: 'todo', text: 'Pay rent tomorrow 15:00' }))).ok).toBe(true)
  expect((await panel.evaluate(() => window.api.quickAdd.submit({ kind: 'todo', text: 'Standup every monday 10am' }))).ok).toBe(true)
  const rent = otdo.todos().find(t => t.title === 'Pay rent')
  const due = new Date(rent.dueDate)
  expect([due.getDate(), due.getHours()]).toEqual([new Date(Date.now() + 864e5).getDate(), 15])
  const stand = otdo.todos().find(t => t.title === 'Standup')
  expect(stand.recurrence).toBe('weekly')
  expect(new Date(stand.dueDate).getDay()).toBe(1)
  // completing a repeating todo spawns the next one, once
  await panel.evaluate(id => window.api.quickAdd.setStatus(id, 'done'), stand.id)
  await expect.poll(() => otdo.todos().filter(t => t.title === 'Standup').length).toBe(2)
  await panel.evaluate(id => window.api.quickAdd.setStatus(id, 'pending'), stand.id)
  await panel.evaluate(id => window.api.quickAdd.setStatus(id, 'done'), stand.id)
  await panel.waitForTimeout(800)
  expect(otdo.todos().filter(t => t.title === 'Standup')).toHaveLength(2)
})

test('Today tab: search, tick, Esc clears then closes', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  for (const t of ['Send invoice', 'Call the bank', 'Review invoice draft', 'Gym']) {
    expect((await panel.evaluate(text => window.api.quickAdd.submit({ kind: 'todo', text }), t)).ok).toBe(true)
  }
  await panel.getByRole('button', { name: 'Today', exact: true }).click()
  const search = panel.getByLabel("Search today's todos")
  await expect(search).toBeFocused()
  await expect(search).toHaveAttribute('placeholder', 'Search 4 todos…')
  await panel.keyboard.type('INVOICE')
  const rows = panel.locator('.divide-y > div')
  await expect(rows).toHaveCount(2)
  await rows.nth(1).getByRole('button').first().click()
  await expect.poll(() => otdo.todos().find(t => t.title === 'Review invoice draft').status).toBe('done')
  await search.focus() // Esc clears the search only while it has focus; elsewhere it closes the panel
  await panel.keyboard.press('Escape')
  await expect(rows).toHaveCount(4)
  await panel.keyboard.press('Escape')
  await expect.poll(() => otdo.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().find(w => w.webContents.getURL().includes('#/quick/panel'))?.isVisible())).toBe(false)
})

test('main renderer crash does not break quick add', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  await otdo.mainWindow('webContents.forcefullyCrashRenderer')
  const res = await panel.evaluate(() => window.api.quickAdd.submit({ kind: 'todo', text: 'After crash' }))
  expect(res).toEqual({ ok: true })
  expect(otdo.todos().filter(t => t.title === 'After crash')).toHaveLength(1)
})

test('Note mode adds a plain line; ⌘K switches mode', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  await panel.getByRole('button', { name: 'Note', exact: true }).click()
  await panel.getByPlaceholder('Note for today…').fill('plain thought')
  await panel.getByPlaceholder('Note for today…').press('Enter')
  await expect(panel.getByText('Added to note')).toBeVisible()
  const today = () => otdo.files().find(f => f.startsWith('calendar/'))
  await expect.poll(() => today() && otdo.read(today())).toBe('plain thought\n')
  expect(otdo.todos()).toEqual([])
  await panel.keyboard.press('Meta+k') // Note → Today
  await expect(panel.getByLabel("Search today's todos")).toBeVisible()
  await panel.keyboard.press('Meta+k') // Today → Links
  await expect(panel.getByLabel('Search links')).toBeVisible()
  await panel.keyboard.press('Meta+k') // Links → Todo
  await expect(panel.getByPlaceholder(/^New todo/)).toBeVisible()
})

test('Today tab: status badge cycles the todo status', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  expect((await panel.evaluate(() => window.api.quickAdd.submit({ kind: 'todo', text: 'Cycle me' }))).ok).toBe(true)
  await panel.getByRole('button', { name: 'Today', exact: true }).click()
  await panel.getByTitle('Change status').first().click()
  await expect.poll(() => otdo.todos()[0].status).toBe('in-progress')
})

test.describe('bubble right-click menu', () => {
  const isVisible = (otdo, hash) => otdo.app.evaluate(({ BrowserWindow }, h) =>
    !!BrowserWindow.getAllWindows().find(w => w.webContents.getURL().includes(h))?.isVisible(), hash)

  async function openMenu(otdo) {
    const bubble = await otdo.window('#/quick/bubble')
    await bubble.getByRole('button').click({ button: 'right' })
    await expect.poll(() => otdo.menu()).toEqual(['Open OTDO', 'Add todo / note…', '', 'Hide floating icon', 'Quit OTDO'])
  }

  test('Open OTDO shows the hidden main window', async ({ win, otdo }) => {
    await otdo.mainWindow('close')
    await openMenu(otdo)
    await otdo.clickMenu('Open OTDO')
    await expect.poll(() => otdo.mainWindow('isVisible')).toBe(true)
  })

  test('Add todo / note… opens the panel', async ({ win, otdo }) => {
    await openMenu(otdo)
    await otdo.clickMenu('Add todo / note…')
    const panel = await otdo.window('#/quick/panel')
    await expect(panel.locator('textarea')).toBeVisible()
    await expect.poll(() => isVisible(otdo, '#/quick/panel')).toBe(true)
  })

  test('Hide floating icon removes the bubble and turns the setting off', async ({ win, otdo }) => {
    await openMenu(otdo)
    await otdo.clickMenu('Hide floating icon')
    await expect.poll(() => otdo.app.windows().some(w => w.url().includes('#/quick/bubble'))).toBe(false)
    await expect.poll(() => otdo.config().settings.quickBubbleEnabled).toBe(false)
  })

  test('Quit OTDO quits the app', async ({ win, otdo }) => {
    await openMenu(otdo)
    const closed = new Promise(r => otdo.app.once('close', r))
    await otdo.clickMenu('Quit OTDO').catch(() => {}) // the process may exit before evaluate returns
    await closed
  })
})

test.describe('settings', () => {
  test.use({ seed: {} }) // no bubble needed

  test('quick-add shortcut can be recorded and cleared', async ({ win, otdo }) => {
    await win.locator('nav[aria-label="App sections"]').getByRole('button', { name: 'Settings' }).click()
    const rec = win.getByText('Quick-add shortcut').locator('xpath=ancestor::*[.//button][1]').getByRole('button')
    await rec.click()
    await expect(rec).toHaveText('Press keys…')
    await win.keyboard.press('Control+Alt+Shift+F9') // unlikely to clash with anything on the tester's machine
    await expect.poll(() => otdo.config().settings.quickAddShortcut).toMatch(/F9/)
    await rec.click()
    await win.keyboard.press('Backspace')
    await expect.poll(() => otdo.config().settings.quickAddShortcut).toBe('')
  })
})

test('still adds after navigating in the main window, and the debug log records it', async ({ win, otdo }) => {
  await win.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await expect(win).toHaveURL(/dashboard/)
  const panel = await openPanel(otdo)
  expect((await panel.evaluate(() => window.api.quickAdd.submit({ kind: 'todo', text: 'Buy milk' }))).ok).toBe(true)
  expect(otdo.todos().map(t => t.title)).toEqual(['Buy milk'])
  await win.getByRole('button', { name: 'Debug log' }).click()
  await expect(win.locator('pre')).toContainText(/add: ok in \d+ ms/)
  await expect(win.locator('pre')).not.toContainText('Buy milk')
  await win.getByRole('button', { name: 'Clear' }).click()
  await expect(win.locator('pre')).toHaveText('Log is empty.')
})

test('switches tabs from the keyboard and keeps the cursor in the field', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  const field = panel.locator('textarea')
  const search = panel.getByLabel("Search today's todos")
  await expect(field).toBeFocused()
  await panel.keyboard.press('ControlOrMeta+3')
  await expect(search).toBeFocused()
  await panel.keyboard.press('ControlOrMeta+1')
  await expect(field).toBeFocused()
  await panel.keyboard.press('ControlOrMeta+2')
  await expect(field).toHaveAttribute('placeholder', 'Note for today…')
  await panel.keyboard.press('ControlOrMeta+k') // note -> today
  await expect(search).toBeFocused()
  await panel.keyboard.press('ControlOrMeta+k') // today -> links
  await expect(panel.getByLabel('Search links')).toBeFocused()
  await panel.keyboard.press('ControlOrMeta+k') // links -> todo
  await expect(field).toBeFocused()
})
