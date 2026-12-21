const { test, expect, note, todo, todoLine, day, openNote } = require('./fixtures')

const nav = (win, label) => win.locator('nav[aria-label="App sections"]').getByRole('button', { name: label }).click()

const a = todo('Low later', { priority: 'low', dueDate: day(5) })
const b = todo('High soon', { priority: 'high', dueDate: day(1) })
const c = todo('Finished', { status: 'done', completedAt: day(0) })
test.use({
  seed: {
    notes: [note('Tasks', `${todoLine(a)}\n${todoLine(b)}\n${todoLine(c, true)}\n`), note('More', `${todoLine(todo('x'))}\n`)],
    todos: [a, b, c],
  },
})

const titles = win => win.locator('[data-todo-id] input[placeholder="Task title..."]').evaluateAll(els => els.map(e => e.value))
const find = (otdo, t) => otdo.todos().find(x => x.id === t.id)

test('todo options: status, priority, due date and repeat', async ({ win, otdo }) => {
  await openNote(win, 'Tasks')
  const row = win.locator(`[data-todo-id="${a.id}"]`)
  await row.getByTitle('Todo options').click()
  await row.getByRole('button', { name: 'high', exact: true }).click()
  await expect.poll(() => find(otdo, a).priority).toBe('high')
  await row.getByText('Due', { exact: true }).locator('..').locator('input').fill('2027-03-04T10:30')
  await expect.poll(() => new Date(find(otdo, a).dueDate).toString()).toBe(new Date(2027, 2, 4, 10, 30).toString())
  await row.getByRole('button', { name: 'Weekly', exact: true }).first().click()
  await expect.poll(() => find(otdo, a).recurrence).toBe('weekly')
  await row.getByRole('button', { name: 'Cancelled', exact: true }).click()
  await expect.poll(() => find(otdo, a).status).toBe('cancelled')
  await expect.poll(() => otdo.read('Tasks.md')).toContain(a.id) // still in the note
})

test('todo notes (description) save to the todo', async ({ win, otdo }) => {
  await openNote(win, 'Tasks')
  await win.locator(`[data-todo-id="${b.id}"]`).getByPlaceholder('Notes...').fill('bring the forms')
  await expect.poll(() => find(otdo, b).description).toBe('bring the forms')
})

test('filter and sort todos in a note', async ({ win }) => {
  await openNote(win, 'Tasks')
  await expect.poll(() => titles(win)).toEqual(['Low later', 'High soon', 'Finished'])
  await win.getByLabel('Sort todos').selectOption('priority')
  await expect.poll(() => titles(win)).toEqual(['High soon', 'Finished', 'Low later']) // high, medium, low
  await win.getByLabel('Sort todos').selectOption('dueDate')
  await expect.poll(async () => (await titles(win)).slice(0, 2)).toEqual(['High soon', 'Low later'])
  await win.getByLabel('Filter todos by status').selectOption('done')
  await expect.poll(() => titles(win)).toEqual(['Finished'])
  await win.getByLabel('Filter todos by status').selectOption('all')
  await expect.poll(async () => (await titles(win)).length).toBe(3)
})

test('dashboard card opens a todo list; ticking there updates the todo', async ({ win, otdo }) => {
  await nav(win, 'Dashboard')
  await win.getByRole('button', { name: /High priority/ }).click()
  const rows = win.locator('[data-todo-row]')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('High soon')
  await rows.first().focus()
  await win.keyboard.press('Space')
  await expect.poll(() => find(otdo, b).status).toBe('done')
})

test('merge todos collects them into one linked note', async ({ win, otdo }) => {
  await nav(win, 'Dashboard')
  await win.getByRole('heading', { name: 'Merge todos' }).click()
  await win.getByRole('button', { name: 'All notes', exact: true }).click()
  await win.getByRole('button', { name: 'Merge into one note' }).click()
  await expect.poll(() => otdo.files()).toContain('All todos.md')
  await expect.poll(() => [a, b, c].every(t => otdo.read('All todos.md').includes(`<!--todo:${t.id}-->`))).toBe(true)
})
