const fs = require('fs')
const path = require('path')
const { format, subDays } = require('date-fns')
const { test, expect, note, todo, todoLine, day, openNote, lines, focusLine, save } = require('./fixtures')

test.describe('create, trash, restore', () => {
  test.use({ seed: { notes: [note('Keep', 'keep me\n'), note('Doomed', 'bye\n')] } })

  test('sidebar New note creates a .md file and opens it', async ({ win, otdo }) => {
    await win.locator('aside').getByTitle('New note').first().click()
    await win.getByPlaceholder('My note').fill('Fresh idea')
    await win.getByPlaceholder('My note').press('Enter')
    await expect(win.locator('aside').getByText('Fresh idea', { exact: true })).toBeVisible()
    await expect.poll(() => otdo.files()).toContain('Fresh idea.md')
  })

  test('delete moves to Trash; restore brings it back', async ({ win, otdo }) => {
    win.on('dialog', d => d.accept())
    const aside = win.locator('aside')
    const rowEl = aside.getByText('Doomed', { exact: true }).first()
    await rowEl.hover()
    await aside.getByTitle('Move to Trash').locator('visible=true').click()
    await expect(aside.getByText('Doomed', { exact: true })).toHaveCount(0)
    await expect.poll(() => otdo.files().some(f => f.startsWith('.otdo-trash') && f.endsWith('Doomed.md'))).toBe(true)
    await aside.getByText('Trash', { exact: true }).click()
    await aside.getByText('Doomed', { exact: true }).hover()
    await aside.getByTitle('Restore').click()
    await expect.poll(() => otdo.files()).toContain('Doomed.md')
    await expect.poll(() => otdo.read('Doomed.md')).toBe('bye\n')
  })
})

test.describe('backlinks and history', () => {
  const target = note('Target', '# Target\nOriginal body line\n')
  test.use({ seed: { notes: [target, note('Source', `# Source\nPlanning with [Target](otdo://note/${target.id}) tomorrow\n`)] } })

  test('backlinks list the linking note and open it', async ({ win }) => {
    await openNote(win, 'Target')
    const bl = win.locator('[aria-label=Backlinks]')
    await expect(bl).toContainText(/Linked from 1 note/i)
    await expect(bl).toContainText('Planning with @Target tomorrow')
    await bl.getByRole('button').first().click()
    await expect.poll(() => lines(win)).toContain('Planning with [Target](otdo://note/' + target.id + ') tomorrow')
  })

  test('saving keeps a version; restore writes it back', async ({ win, otdo }) => {
    await openNote(win, 'Target')
    await focusLine(win, 'Original body line')
    await win.keyboard.type(' EDITED')
    await save(win)
    await expect.poll(() => otdo.read('Target.md')).toContain('EDITED')
    const histDir = path.join(otdo.notesDir, '.otdo-history', target.id)
    expect(fs.readdirSync(histDir)).toHaveLength(1)
    await win.getByTitle('Version history').click()
    await expect(win.locator('[aria-label=Versions]').locator('..')).toContainText('Original body line')
    await win.getByRole('button', { name: 'Restore this version' }).click()
    await expect.poll(() => otdo.read('Target.md')).toBe(target.body)
    await expect.poll(() => lines(win)).toContain('Original body line')
  })
})

test.describe('todos in notes', () => {
  const [alpha, beta, gamma] = [todo('Alpha'), todo('Beta'), todo('Gamma')]
  test.use({
    seed: {
      notes: [note('Work', `# Work\n${[alpha, beta, gamma].map(t => todoLine(t)).join('\n')}\n`), note('Later', '# Later\n')],
      todos: [alpha, beta, gamma],
    },
  })
  const find = (otdo, title) => otdo.todos().find(t => t.title === title)
  const todoRow = (win, t) => win.locator(`[data-todo-id="${t.id}"]`)

  test('header menus change priority and status', async ({ win, otdo }) => {
    await openNote(win, 'Work')
    await todoRow(win, alpha).getByTitle('Change priority').click()
    await todoRow(win, alpha).getByRole('menuitemradio', { name: 'high' }).click()
    await expect.poll(() => find(otdo, 'Alpha').priority).toBe('high')
    await expect(win.getByRole('menu')).toHaveCount(0)
    await todoRow(win, beta).getByTitle('Change status').click()
    await todoRow(win, beta).getByRole('menuitemradio', { name: 'Active' }).click()
    await expect.poll(() => find(otdo, 'Beta').status).toBe('in-progress')
  })

  test('delete shows an undo toast; undo restores the todo', async ({ win, otdo }) => {
    await openNote(win, 'Work')
    await todoRow(win, gamma).getByLabel('Delete todo').click()
    await expect.poll(() => find(otdo, 'Gamma')).toBeUndefined()
    await expect(win.getByText('Todo deleted')).toBeVisible()
    await win.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => find(otdo, 'Gamma')?.id).toBe(gamma.id)
    await expect(todoRow(win, gamma)).toBeVisible()
  })

  test('move to another note keeps status', async ({ win, otdo }) => {
    await openNote(win, 'Work')
    await todoRow(win, beta).getByLabel('Move to note').click()
    await win.getByRole('button', { name: 'Later', exact: true }).click()
    await expect.poll(() => otdo.read('Later.md')).toContain(beta.id)
    await expect.poll(() => otdo.read('Work.md')).not.toContain(beta.id)
  })
})

test.describe('upcoming', () => {
  test.use({
    seed: {
      todos: [todo('In ten days', { dueDate: day(10) }), todo('Later this week', { dueDate: day(2) }),
        todo('Was due', { dueDate: day(-3) }), todo('Due today', { dueDate: day(0, 23) })],
    },
  })

  test('groups overdue → today → later; keyboard marks done', async ({ win, otdo }) => {
    await win.locator('nav[aria-label="App sections"]').getByRole('button', { name: 'Upcoming' }).click()
    const text = (await win.locator('.max-w-4xl').innerText()).toLowerCase()
    const idx = ['overdue', 'was due', 'today', 'due today', 'later this week'].map(s => text.indexOf(s))
    expect(idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])), `order in: ${text}`).toBe(true)
    expect(text).not.toContain('in ten days')
    await expect(win.locator(':focus')).toHaveAttribute('data-todo-row', /.*/)
    await expect(win.locator(':focus')).toContainText('Was due')
    await win.keyboard.press('Space')
    await expect.poll(() => otdo.todos().find(t => t.title === 'Was due').status).toBe('done')
  })
})

test.describe('daily notes', () => {
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const yesterday = new Date(Date.now() - 864e5)
  const [open1, open2, done] = [todo('Open one'), todo('Open two'), todo('Done one', { status: 'done' })]
  test.use({
    seed: {
      notes: [note('Yesterday', `${todoLine(open1)}\n${todoLine(open2)}\n${todoLine(done, true)}\n`, { folder: 'calendar', calendarDate: ymd(yesterday) })],
      todos: [open1, open2, done],
    },
  })

  test('today\'s note offers to carry over open todos', async ({ win, otdo }) => {
    await win.locator('aside').getByRole('button', { name: String(new Date().getDate()), exact: true }).locator('visible=true').last().click()
    await expect(win.getByText('2 unfinished todos')).toBeVisible()
    await win.getByRole('button', { name: 'Move to today' }).click()
    await expect(win.getByText(/unfinished todo/)).toHaveCount(0)
    await expect.poll(() => otdo.read('calendar/Yesterday.md')).not.toContain(open1.id)
    expect(otdo.read('calendar/Yesterday.md')).toContain(done.id)
    const todayFile = () => otdo.files().find(f => f.startsWith('calendar') && !f.includes('Yesterday'))
    await expect.poll(() => todayFile() && otdo.read(todayFile())).toContain(open1.id)
    expect(otdo.read(todayFile())).toContain(open2.id)
  })
})

test.describe('daily notes in the sidebar', () => {
  const ago = n => subDays(new Date(), n)
  const daily = (d, extra) => note(format(d, 'MMM d, yyyy'), 'x\n', { folder: 'calendar', calendarDate: format(d, 'yyyy-MM-dd'), ...extra })
  test.use({
    // Oldest first, like the app creates them.
    seed: async ({}, use) => use({ notes: [daily(ago(75)), daily(ago(40)), daily(ago(3)), daily(ago(1)), daily(ago(0)), note('Plan', 'x\n')] }),
  })
  const month = n => format(ago(n), 'MMMM yyyy')

  test('recent days newest first, older ones in collapsed months', async ({ win }) => {
    const aside = win.locator('aside')
    const threeAgo = format(ago(3), ago(3).getFullYear() === new Date().getFullYear() ? 'EEE, MMM d' : 'MMM d, yyyy')
    await expect(aside.getByText('Plan', { exact: true })).toBeVisible()
    const text = await aside.innerText()
    const order = ['Daily notes', 'Yesterday', threeAgo, month(40), month(75), 'Plan'].map(t => text.indexOf(t))
    expect(order).not.toContain(-1)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(text.indexOf('Today')).toBeLessThan(text.indexOf('Yesterday'))

    const old = aside.getByTitle(format(ago(40), 'MMM d, yyyy')).or(aside.getByText(format(ago(40), 'MMM d, yyyy')))
    await expect(old).toHaveCount(0)
    const header = aside.getByRole('button', { name: month(40) })
    await expect(header).toHaveAttribute('aria-expanded', 'false')
    await header.click()
    await expect(old.first()).toBeVisible()
  })

  test('opening an old day reveals its month', async ({ win }) => {
    await win.keyboard.press('Meta+Shift+p')
    await win.keyboard.type(format(ago(75), 'MMM d, yyyy'))
    await win.waitForTimeout(300)
    await win.keyboard.press('Enter')
    await expect(win.locator('aside').getByRole('button', { name: month(75) })).toHaveAttribute('aria-expanded', 'true')
    await expect(win.locator('aside [aria-current]')).toBeInViewport()
    await expect(win.locator('aside').getByRole('button', { name: month(40) })).toHaveAttribute('aria-expanded', 'false')
  })

  test('collapsed section stays collapsed after a reload', async ({ win, otdo }) => {
    const aside = win.locator('aside')
    await aside.getByText('Daily notes').click()
    await expect(aside.getByText('Yesterday')).toHaveCount(0)
    await expect.poll(() => otdo.config().settings.sidebarDailyOpen).toBe(false)
    await win.reload()
    await expect(aside.getByText('Plan', { exact: true })).toBeVisible()
    await expect(aside.getByText('Yesterday')).toHaveCount(0)
  })
})
