const { test, expect } = require('./fixtures')

const now = () => Math.floor(Date.now() / 1000)
const item = (id, title, extra = {}) => ({ id, title, status: 'pending', date_created: now() + 60, source_type: 'message', ...extra })
const answer = (otdo, todos) => otdo.app.evaluate((_e, t) => { global.__otdoSlack = { ok: true, todos: t } }, todos)
const titles = otdo => otdo.todos().map(t => t.title)

test('Slack to-dos saved after connecting land in today’s note once', async ({ win, otdo }) => {
  const due = now() + 3600
  const saved = item('a', 'Review <!--x--> launch\ndoc tomorrow', { date_due: due, permalink: 'https://example.slack.com/archives/C1/p1' })
  const old = item('old', 'Saved long ago', { date_created: now() - 3600 })
  await answer(otdo, [saved, old])

  await win.locator('nav[aria-label="App sections"]').getByRole('button', { name: 'Settings' }).click()
  await win.getByPlaceholder('xoxp-...').fill('xoxp-test')
  await win.getByRole('button', { name: 'Connect Slack' }).click()

  await expect.poll(() => titles(otdo)).toEqual(['Review x launch doc tomorrow'])
  const [todo] = otdo.todos()
  expect(todo.description).toBe(saved.permalink)
  expect(todo.dueDate).toBe(new Date(due * 1000).toISOString())
  const dayNote = () => {
    const meta = otdo.config().notesMeta.notes.find(n => n.calendarDate)
    return meta ? otdo.read(meta.path) : ''
  }
  await expect.poll(dayNote).toContain(`<!--todo:${todo.id}-->`)

  // Restarting the sync (reload) sees the same item again, plus a new one.
  await answer(otdo, [item('b', 'Second'), saved, old])
  await otdo.mainWindow('webContents.reload')
  await expect.poll(() => titles(otdo)).toEqual(['Review x launch doc tomorrow', 'Second'])
  await expect.poll(() => dayNote().match(/<!--todo:/g).length).toBe(2)
})

test('a rejected Slack token is reported and nothing connects', async ({ win, otdo }) => {
  await win.locator('nav[aria-label="App sections"]').getByRole('button', { name: 'Settings' }).click()
  await win.getByPlaceholder('xoxp-...').fill('xoxp-wrong')
  await win.getByRole('button', { name: 'Connect Slack' }).click()
  await expect(win.getByRole('alert')).toContainText('Invalid token')
  await expect(win.getByRole('button', { name: 'Connect Slack' })).toBeVisible()
  expect(otdo.config().settings.slackConnected).toBeFalsy()
})
