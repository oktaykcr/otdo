const fs = require('fs')
const path = require('path')
const { test, expect, note, todo, todoLine, day, openNote, dragTo } = require('./fixtures')

const nav = (win, label) => win.locator('nav[aria-label="App sections"]').getByRole('button', { name: label }).click()
const sidebarNote = (win, name) => win.locator('aside').getByText(name, { exact: true })

test.describe('folder scan', () => {
  test.use({ seed: { notes: [note('Known', 'known\n')], files: { 'Loose.md': 'found on launch\n', 'sub/Nested.md': 'nested\n' } } })

  test('notes already in the folder are listed on launch', async ({ win }) => {
    await expect(sidebarNote(win, 'Loose')).toBeVisible()
    await openNote(win, 'Loose')
    await expect(win.locator('[data-block-index] textarea').first()).toHaveValue('found on launch')
  })

  test('Settings → Sync from folder imports files added while running', async ({ win, otdo }) => {
    await expect(sidebarNote(win, 'Loose')).toBeVisible() // launch scan finished, so the next file is new to it
    fs.writeFileSync(path.join(otdo.notesDir, 'Dropped in.md'), 'added later\n')
    await nav(win, 'Settings')
    await win.getByRole('button', { name: 'Sync from folder' }).click()
    await expect(win.getByText(/1 item\(s\) imported/)).toBeVisible()
    await expect(sidebarNote(win, 'Dropped in')).toBeVisible()
  })
})

test.describe('backup', () => {
  const t = todo('Backed up todo')
  test.use({ seed: { notes: [note('Saved', `${todoLine(t)}\n`)], todos: [t] } })

  test('export writes a JSON file; restore brings deleted data back', async ({ win, otdo }) => {
    win.on('dialog', d => d.accept())
    const file = path.join(otdo.root, 'backup.json')
    await otdo.dialogAnswer(file)
    await nav(win, 'Settings')
    await win.getByRole('button', { name: 'Export backup' }).click()
    await expect(win.getByText('Backup saved')).toBeVisible()
    const backup = JSON.parse(fs.readFileSync(file, 'utf8'))
    expect(backup.otdoBackup).toBe(1)
    expect(backup.data.todos.map(x => x.title)).toEqual(['Backed up todo'])

    // lose the todo, then restore (the app reloads)
    await openNote(win, 'Saved')
    await win.locator(`[data-todo-id="${t.id}"]`).getByLabel('Delete todo').click()
    await expect.poll(() => otdo.todos()).toEqual([])
    await nav(win, 'Settings')
    await win.getByRole('button', { name: 'Restore backup' }).click()
    await expect.poll(() => otdo.todos().map(x => x.title), { timeout: 10_000 }).toEqual(['Backed up todo'])
    await expect(win.locator('nav[aria-label="App sections"]')).toBeVisible()
    await expect(sidebarNote(win, 'Saved')).toBeVisible()
  })
})

test.describe('folders', () => {
  test.use({ seed: { notes: [note('Inside', 'in folder\n', { folder: 'Projects' }), note('Outside', 'x\n')] } })

  test('create a folder and a note inside it', async ({ win, otdo }) => {
    await win.locator('aside').getByTitle('New folder').first().click()
    await win.getByPlaceholder('My folder').fill('Ideas')
    await win.getByRole('button', { name: 'Create' }).click()
    await expect(sidebarNote(win, 'Ideas')).toBeVisible()
    await expect.poll(() => fs.existsSync(path.join(otdo.notesDir, 'Ideas'))).toBe(true)
    const folderRow = sidebarNote(win, 'Ideas').locator('..')
    await folderRow.hover()
    await folderRow.getByRole('button').first().click() // + new note in folder
    await win.getByPlaceholder('My note').fill('Idea one')
    await win.getByPlaceholder('My note').press('Enter')
    await expect.poll(() => otdo.files()).toContain('Ideas/Idea one.md')
  })

  test('deleting a folder moves its notes to Trash', async ({ win, otdo }) => {
    win.on('dialog', d => d.accept())
    const folderRow = sidebarNote(win, 'Projects').locator('..')
    await folderRow.hover()
    await folderRow.getByTitle('Delete folder').click()
    await expect(sidebarNote(win, 'Projects')).toHaveCount(0)
    await expect.poll(() => otdo.files().filter(f => f.endsWith('Inside.md'))).toEqual([expect.stringMatching(/^\.otdo-trash\//)])
    await expect.poll(() => fs.existsSync(path.join(otdo.notesDir, 'Projects'))).toBe(false)
  })

  test('rename from the context menu renames the file', async ({ win, otdo }) => {
    await sidebarNote(win, 'Outside').click({ button: 'right' })
    const input = win.getByText('Rename', { exact: true }).locator('..').locator('input')
    await input.fill('Renamed')
    await input.press('Enter')
    await expect(sidebarNote(win, 'Renamed')).toBeVisible()
    await expect.poll(() => otdo.files()).toContain('Renamed.md')
    expect(otdo.files()).not.toContain('Outside.md')
  })

  test('pin button pins the note', async ({ win, otdo }) => {
    const outside = sidebarNote(win, 'Outside')
    await outside.hover()
    await outside.locator('..').getByTitle('Pin note').click()
    await expect.poll(() => otdo.config().notesMeta.notes.find(n => n.name === 'Outside').pinned).toBe(true)
  })
})

test.describe('trash', () => {
  test.use({
    seed: {
      notes: [
        note('Recent bin', 'r\n', { deletedAt: day(-1) }),
        note('Old bin', 'o\n', { deletedAt: day(-30) }), // past the 14-day default retention
        note('Other bin', 'x\n', { deletedAt: day(-2) }),
      ],
    },
  })

  test('expired notes are purged on launch', async ({ win, otdo }) => {
    await expect.poll(() => otdo.config().notesMeta.notes.map(n => n.name).sort()).toEqual(['Other bin', 'Recent bin'])
    expect(otdo.files().some(f => f.endsWith('Old bin.md'))).toBe(false)
  })

  test('delete forever and empty trash', async ({ win, otdo }) => {
    win.on('dialog', d => d.accept())
    const aside = win.locator('aside')
    await aside.getByText('Trash', { exact: true }).click()
    await aside.getByText('Recent bin', { exact: true }).hover()
    await aside.getByTitle('Delete forever').locator('visible=true').click()
    await expect.poll(() => otdo.files().some(f => f.endsWith('Recent bin.md'))).toBe(false)
    await aside.getByTitle('Empty Trash').click()
    await expect(aside.getByText('Trash', { exact: true })).toHaveCount(0)
    await expect.poll(() => otdo.files().filter(f => f.startsWith('.otdo-trash'))).toEqual([])
  })
})

test.describe('folder drag & drop', () => {
  test.use({
    seed: {
      folders: ['Alpha', 'Beta', 'Gamma'],
      notes: [note('One', '1\n'), note('Two', '2\n'), note('Three', '3\n')],
    },
  })
  const row = (win, name) => sidebarNote(win, name).locator('..')
  const meta = otdo => otdo.config().notesMeta
  const folderOrder = otdo => meta(otdo).folders.filter(f => !f.parentId).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map(f => f.name)
  const noteOrder = async win => win.locator('aside').getByText(/^(One|Two|Three)$/).allInnerTexts()

  test('dropping a folder on the top edge of another reorders them', async ({ win, otdo }) => {
    await dragTo(row(win, 'Gamma'), row(win, 'Alpha'), 0.1)
    await expect.poll(() => folderOrder(otdo)).toEqual(['Gamma', 'Alpha', 'Beta'])
    await expect.poll(() => win.locator('aside').getByText(/^(Alpha|Beta|Gamma)$/).allInnerTexts()).toEqual(['Gamma', 'Alpha', 'Beta'])
  })

  test('dropping a folder in the middle of another nests it (also on disk)', async ({ win, otdo }) => {
    await dragTo(row(win, 'Beta'), row(win, 'Alpha'), 0.5)
    await expect.poll(() => {
      const { folders } = meta(otdo)
      return folders.find(f => f.name === 'Beta').parentId === folders.find(f => f.name === 'Alpha').id
    }).toBe(true)
    await expect.poll(() => fs.existsSync(path.join(otdo.notesDir, 'Alpha', 'Beta'))).toBe(true)
    expect(fs.existsSync(path.join(otdo.notesDir, 'Beta'))).toBe(false)
  })

  test('a folder cannot be dropped into its own child', async ({ win, otdo }) => {
    await dragTo(row(win, 'Beta'), row(win, 'Alpha'), 0.5)
    await expect.poll(() => fs.existsSync(path.join(otdo.notesDir, 'Alpha', 'Beta'))).toBe(true)
    await expect(sidebarNote(win, 'Beta')).toBeVisible()
    await dragTo(row(win, 'Alpha'), row(win, 'Beta'), 0.5)
    await win.waitForTimeout(500)
    expect(meta(otdo).folders.find(f => f.name === 'Alpha').parentId).toBeFalsy()
    expect(fs.existsSync(path.join(otdo.notesDir, 'Alpha', 'Beta'))).toBe(true)
  })

  test('dropping a note on a folder moves its file there', async ({ win, otdo }) => {
    await dragTo(row(win, 'Two'), row(win, 'Gamma'))
    await expect.poll(() => otdo.files()).toContain('Gamma/Two.md')
    expect(otdo.files()).not.toContain('Two.md')
  })

  test('dropping a note above another reorders notes', async ({ win }) => {
    const before = await noteOrder(win)
    expect(before).toEqual(['One', 'Two', 'Three'])
    await dragTo(row(win, 'Three'), row(win, 'One'), 0.1)
    await expect.poll(() => noteOrder(win)).toEqual(['Three', 'One', 'Two'])
  })

  test('folder rename from its context menu renames the directory', async ({ win, otdo }) => {
    await sidebarNote(win, 'Gamma').click({ button: 'right' })
    const input = win.getByText('Rename', { exact: true }).locator('..').locator('input')
    await input.fill('Delta')
    await input.press('Enter')
    await expect(sidebarNote(win, 'Delta')).toBeVisible()
    await expect.poll(() => fs.existsSync(path.join(otdo.notesDir, 'Delta'))).toBe(true)
  })
})
