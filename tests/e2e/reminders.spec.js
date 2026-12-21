const { test, expect, note, todo, todoLine, openNote } = require('./fixtures')

const nav = (win, label) => win.locator('nav[aria-label="App sections"]').getByRole('button', { name: label }).click()
const reminder = extra => ({ enabled: true, type: 'daily', time: '09:00', dayOfWeek: 1, at: null, telegram: false, ...extra })

test.describe('firing', () => {
  // Due a few seconds after launch (computed per test, not at file load); the app re-schedules enabled reminders on startup.
  test.use({
    seed: async ({}, use) => {
      const soon = todo('Call the dentist', { reminder: reminder({ type: 'once', at: new Date(Date.now() + 6000).toISOString() }) })
      await use({ notes: [note('Errands', `${todoLine(soon)}\n`)], todos: [soon] })
    },
  })

  test('once reminder notifies, lands in history and turns itself off', async ({ win, otdo }) => {
    await expect.poll(() => otdo.notifications(), { timeout: 15_000 }).toContainEqual(expect.objectContaining({ title: 'Call the dentist' }))
    await expect.poll(() => otdo.todos()[0].reminder.enabled).toBe(false)
    await nav(win, 'Notifications')
    await expect(win.getByText(/History \(1\)/)).toBeVisible()
    await expect(win.locator('body')).toContainText('Call the dentist')
    await expect(win.getByText(/Active reminders/)).toHaveCount(0)
  })
})

test.describe('scheduling', () => {
  const t = todo('Water plants')
  const later = todo('Pay rent', { reminder: reminder({ time: '08:30' }) })
  test.use({ seed: { notes: [note('Home', `${todoLine(t)}\n${todoLine(later)}\n`)], todos: [t, later] } })

  test('enabled reminders are re-armed on startup and listed', async ({ win }) => {
    await expect.poll(async () => (await win.evaluate(() => window.api.reminder.list())).map(r => r.id)).toEqual([later.id])
    await nav(win, 'Notifications')
    await expect(win.getByText('Active reminders (1)')).toBeVisible()
    await expect(win.locator('body')).toContainText('Pay rent')
  })

  test('todo options → enable reminder schedules it; cancel removes it', async ({ win, otdo }) => {
    await openNote(win, 'Home')
    const row = win.locator(`[data-todo-id="${t.id}"]`)
    await row.getByTitle('Todo options').click()
    await row.getByText('Enable reminder').locator('..').getByRole('switch').click()
    await row.getByRole('button', { name: 'Weekly', exact: true }).last().click()
    await expect.poll(() => otdo.todos().find(x => x.id === t.id).reminder).toMatchObject({ enabled: true, type: 'weekly' })
    await expect.poll(async () => (await win.evaluate(() => window.api.reminder.list())).map(r => r.id).sort()).toEqual([t.id, later.id].sort())
    await nav(win, 'Notifications')
    await expect(win.getByText('Active reminders (2)')).toBeVisible()
    await win.getByTitle('Cancel reminder').first().click()
    await expect(win.getByText('Active reminders (1)')).toBeVisible()
  })

  test('note reminder from the tags bar', async ({ win }) => {
    await openNote(win, 'Home')
    await win.getByTitle('Set note reminder').click()
    await win.getByText('Note reminder').waitFor()
    await win.getByText('Reminders', { exact: true }).locator('..').getByRole('switch').click()
    await win.getByRole('button', { name: 'Done' }).click()
    await expect.poll(async () => (await win.evaluate(() => window.api.reminder.list())).map(r => r.scope)).toContain('note')
  })
})

test('palette "remind 15:00 …" creates a quick reminder', async ({ win, otdo }) => {
  await win.keyboard.press('Meta+Shift+p')
  await win.keyboard.type('remind 15:00 call mom')
  await win.keyboard.press('Enter')
  await expect.poll(() => (otdo.config().quickReminders || []).map(r => [r.title, r.reminder.time, r.reminder.enabled]))
    .toEqual([['call mom', '15:00', true]])
  await expect.poll(async () => (await win.evaluate(() => window.api.reminder.list())).map(r => r.scope)).toEqual(['quick'])
})
