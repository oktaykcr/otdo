const { test, expect, note, openNote, lines, focusLine, save } = require('./fixtures')

const other = note('Other note', 'other\n')
test.use({ seed: { notes: [note('Doc', 'first line\nsecond word here\n'), other] } })
test.beforeEach(async ({ win }) => openNote(win, 'Doc'))
const file = otdo => otdo.read('Doc.md')

/** New empty line after `after`, then run a slash command by its label. */
async function slash(win, after, label) {
  await focusLine(win, after)
  await win.keyboard.press('Enter')
  await expect.poll(() => win.evaluate(() => document.activeElement.value)).toBe('')
  await win.keyboard.type('/')
  await win.locator('[data-slash-idx]').filter({ hasText: new RegExp(`^${label}`) }).first().dispatchEvent('mousedown')
}

test('slash: table is saved as a markdown table', async ({ win, otdo }) => {
  await slash(win, 'first line', 'Table')
  const header = win.getByPlaceholder('Header').first()
  await header.fill('Name')
  await save(win)
  await expect.poll(() => file(otdo)).toMatch(/\| Name \|.*\n\|\s*-+/)
})

test('slash: code block keeps its fences and text', async ({ win, otdo }) => {
  await slash(win, 'first line', 'Code Block')
  await win.keyboard.type('const x = 1')
  await save(win)
  await expect.poll(() => file(otdo)).toMatch(/```[a-z]*\nconst x = 1\n```/)
})

test('slash: divider, date and time inserts', async ({ win, otdo }) => {
  await slash(win, 'first line', 'Divider')
  await save(win)
  await expect.poll(() => file(otdo)).toContain('\n---\n')
  await slash(win, 'second word here', 'Date')
  const d = new Date()
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await expect.poll(() => lines(win)).toContain(iso)
  await slash(win, iso, 'Time')
  await expect.poll(async () => (await lines(win)).some(v => /^\d{2}:\d{2}$/.test(v))).toBe(true)
})

test('inline formatting: ⌘B, toolbar italic, ⌘⇧E code', async ({ win }) => {
  await focusLine(win, 'second word here', 7, 11) // "word"
  await win.keyboard.press('Meta+b')
  await expect.poll(() => lines(win)).toContain('second **word** here')
  await focusLine(win, 'first line', 0, 5)
  await win.getByTitle('Italic (⌘I)').click()
  await expect.poll(() => lines(win)).toContain('*first* line')
  await focusLine(win, '*first* line', 8, 12)
  await win.keyboard.press('Meta+Shift+e')
  await expect.poll(() => lines(win)).toContain('*first* `line`')
})

test('⌘K adds a link to the selection', async ({ win }) => {
  await focusLine(win, 'first line', 6, 10)
  await win.keyboard.press('Meta+k')
  await win.getByPlaceholder('https://example.com').fill('https://otdo.test')
  await win.getByPlaceholder('https://example.com').press('Enter')
  await expect.poll(() => lines(win)).toContain('first [line](https://otdo.test)')
})

test('@ mention links another note', async ({ win, otdo }) => {
  await focusLine(win, 'first line')
  await win.keyboard.type(' @Oth')
  await expect(win.locator('[data-mention-idx]').first()).toContainText('Other note')
  await win.keyboard.press('Enter')
  await expect.poll(() => lines(win)).toContain(`first line [Other note](otdo://note/${other.id})`)
})

test('tags: search existing tags, create a new one, Esc cancels', async ({ win, otdo }) => {
  const add = async () => {
    await win.getByRole('button', { name: 'Add tag' }).click()
    return win.getByRole('combobox', { name: 'Search or create a tag' })
  }
  const pick = async text => { const box = await add(); await box.fill(text); return win.getByRole('option') }
  const tagsOf = name => otdo.config().notesMeta.notes.find(n => n.name === name).tags

  await openNote(win, 'Other note')
  const options = await pick('Work Stuff')
  await expect(options).toHaveText(['Create #work-stuff'])
  await win.keyboard.press('Enter')
  await expect.poll(() => tagsOf('Other note')).toEqual(['work-stuff'])

  await openNote(win, 'Doc')
  await expect(await pick('stu')).toHaveText(['#work-stuff1', 'Create #stu'])
  await win.keyboard.press('Escape')
  await expect(win.getByRole('option')).toHaveCount(0)
  expect(tagsOf('Doc')).toEqual([])

  await pick('stu')
  await win.keyboard.press('Enter') // the existing tag comes first
  await expect.poll(() => tagsOf('Doc')).toEqual(['work-stuff'])

  await pick('stu')
  await win.getByRole('option', { name: 'Create #stu' }).click()
  await expect.poll(() => tagsOf('Doc')).toEqual(['work-stuff', 'stu'])
})

test('tags: add a tag to the note', async ({ win, otdo }) => {
  await win.getByRole('button', { name: 'Add tag' }).click()
  await win.getByPlaceholder('tag name').fill('work')
  await win.getByPlaceholder('tag name').press('Enter')
  await expect.poll(() => otdo.config().notesMeta.notes.find(n => n.name === 'Doc').tags).toEqual(['work'])
  await expect(win.getByText('#work').or(win.getByText('work', { exact: true })).first()).toBeVisible()
})
