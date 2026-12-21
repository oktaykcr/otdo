const { test, expect, note, todo, todoLine, openNote } = require('./fixtures')

const pay = todo('Pay invoice', { description: 'invoice details' })
test.use({
  seed: {
    notes: [note('Billing', `# Billing\nInvoice 2024-01 sent\ninvoice 2024-02 pending\n${todoLine(pay)}\n`), note('Other', 'quarterly budget review\n')],
    todos: [pay],
  },
})

const body = otdo => otdo.read('Billing.md').trim().split('\n').slice(1).join(' | ')

test('find: counts, match case, regex, invalid regex', async ({ win }) => {
  await openNote(win, 'Billing')
  await win.keyboard.press('Meta+f')
  const find = win.getByLabel('Find in note')
  const label = win.locator('[role=search] span.font-mono')
  await find.fill('invoice')
  await expect(label).toHaveText('1 of 4')
  await win.keyboard.press('Alt+c')
  await expect(label).toHaveText('1 of 3')
  await win.keyboard.press('Alt+c')
  await win.locator('[title^="Use regular expression"]').click()
  await find.fill('(\\d{4})-(\\d{2})')
  await expect(label).toHaveText('1 of 2')
  await find.fill('(')
  await expect(label).toHaveText('Invalid regex')
  await win.keyboard.press('Escape')
  await expect(win.locator('[role=search]')).toHaveCount(0)
})

test('replace all with groups, undo, and replace in todo title', async ({ win, otdo }) => {
  await openNote(win, 'Billing')
  await win.keyboard.press('Meta+Alt+f')
  await win.locator('[title^="Use regular expression"]').click()
  await win.getByLabel('Find in note').fill('(\\d{4})-(\\d{2})')
  await win.getByLabel('Replace with').fill('$2/$1')
  await win.getByLabel('Replace with').press('Meta+Enter')
  await expect.poll(() => body(otdo)).toMatch(/^Invoice 01\/2024 sent \| invoice 02\/2024 pending/)
  await win.locator('[data-block-index="1"] textarea').focus()
  await win.keyboard.press('Meta+z')
  await expect.poll(() => body(otdo)).toMatch(/^Invoice 2024-01 sent/)
  await win.keyboard.press('Meta+Alt+f')
  await win.locator('[title^="Use regular expression"]').click()
  await win.getByLabel('Find in note').fill('Pay')
  await win.getByLabel('Replace with').fill('Send')
  await win.getByLabel('Replace with').press('Meta+Enter')
  await expect.poll(() => otdo.todos()[0].title).toBe('Send invoice')
  await expect.poll(() => body(otdo)).toContain('- [ ] Send invoice')
})

test('command palette: recent notes and full-text search', async ({ win }) => {
  await openNote(win, 'Other')
  await openNote(win, 'Billing')
  await win.keyboard.press('Meta+Shift+p')
  await expect(win.locator('[data-cmd-idx="0"]')).toContainText('Billing')
  await win.keyboard.type('quarterly')
  await expect(win.locator('[data-cmd-idx]').filter({ hasText: /quarterly budget/i })).toContainText('in text')
  await win.keyboard.press('Enter')
  await expect(win.getByLabel('Find in note')).toHaveValue('quarterly')
})

test('tabs: ⌘1 / ⌘2 switch tabs', async ({ win }) => {
  await openNote(win, 'Billing')
  await win.getByLabel('New tab').click()
  await openNote(win, 'Other')
  await win.keyboard.press('Meta+1')
  await expect(win.locator('[data-block-index] textarea').first()).toHaveValue('Billing')
  await win.keyboard.press('Meta+2')
  await expect(win.locator('[data-block-index] textarea').first()).toHaveValue('quarterly budget review')
})
