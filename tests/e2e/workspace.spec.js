const fs = require('fs')
const path = require('path')
const { test, expect, note, todo, todoLine, openNote, lines, focusLine } = require('./fixtures')

const nav = (win, label) => win.locator('nav[aria-label="App sections"]').getByRole('button', { name: label }).click()
const moreActions = async (win, item) => {
  await win.getByRole('button', { name: 'More actions' }).click()
  await win.getByRole('menuitem', { name: item }).click()
}

const t = todo('Ship it')
const beta = note('Beta', 'beta body\n')
test.use({
  seed: {
    notes: [note('Alpha', `# Alpha\nSome **bold** text about [Beta](otdo://note/${beta.id})\n${todoLine(t)}\n`), beta],
    todos: [t],
  },
})

test.describe('tabs', () => {
  test('split right shows two panes; pinned tab survives Close All', async ({ win }) => {
    await openNote(win, 'Alpha')
    const tab = win.getByLabel('Close tab').first().locator('..')
    await tab.click({ button: 'right' })
    await win.getByRole('button', { name: 'Split Right' }).click()
    await expect.poll(async () => (await lines(win)).filter(v => v === 'Alpha').length).toBe(2)

    await win.getByLabel('Close tab').first().locator('..').click({ button: 'right' })
    await win.getByRole('button', { name: 'Pin', exact: true }).click()
    await win.getByLabel('New tab').first().click()
    await openNote(win, 'Beta')
    await win.getByLabel('Close tab').first().locator('..').click({ button: 'right' })
    await win.getByRole('button', { name: 'Close All' }).click()
    await expect.poll(async () => (await lines(win)).includes('beta body')).toBe(false)
    await expect.poll(async () => (await lines(win)).includes('Alpha')).toBe(true)
  })

  test('⌘9 jumps to the last tab', async ({ win }) => {
    await openNote(win, 'Alpha')
    await win.getByLabel('New tab').first().click()
    await openNote(win, 'Beta')
    await win.keyboard.press('Meta+1')
    await expect(win.locator('[data-block-index] textarea').first()).toHaveValue('Alpha')
    await win.keyboard.press('Meta+9')
    await expect(win.locator('[data-block-index] textarea').first()).toHaveValue('beta body')
  })
})

test('source view shows the raw markdown', async ({ win }) => {
  await openNote(win, 'Alpha')
  await moreActions(win, 'Show source')
  const source = win.getByText('Source', { exact: true }).locator('xpath=ancestor::*[.//textarea or .//pre][1]')
  await expect(source).toContainText('Some **bold** text')
  await expect(source).toContainText(`<!--todo:${t.id}-->`)
  await win.getByTitle('Close source view').click()
  await expect(win.getByTitle('Close source view')).toHaveCount(0)
})

test.describe('export', () => {
  for (const [label, ext, check] of [
    ['Markdown', 'md', s => s.toString().includes('Some **bold** text')],
    ['HTML', 'html', s => /<html/i.test(s.toString()) && s.toString().includes('bold')],
    ['PDF', 'pdf', s => s.subarray(0, 4).toString() === '%PDF'],
    ['PNG', 'png', s => s.subarray(1, 4).toString() === 'PNG'],
    ['JPG', 'jpg', s => s[0] === 0xff && s[1] === 0xd8], // JPEG SOI marker
  ]) {
    test(`note → ${label}`, async ({ win, otdo }) => {
      const out = path.join(otdo.root, `out.${ext}`)
      await otdo.dialogAnswer(out)
      await openNote(win, 'Alpha')
      await moreActions(win, /^Export/)
      await win.getByRole('button', { name: new RegExp(`^${label}`) }).click()
      await win.getByRole('button', { name: `Export as ${ext.toUpperCase()}` }).click()
      await expect.poll(() => fs.existsSync(out) && check(fs.readFileSync(out)), { timeout: 15_000 }).toBe(true)
    })
  }

  test('activity report → CSV', async ({ win, otdo }) => {
    const out = path.join(otdo.root, 'report.csv')
    await otdo.dialogAnswer(out)
    await nav(win, 'Dashboard')
    await win.getByRole('heading', { name: 'Activity report' }).click()
    await win.getByRole('button', { name: 'Export' }).click()
    await win.getByRole('button', { name: 'CSV' }).click()
    await expect.poll(() => fs.existsSync(out) && fs.readFileSync(out, 'utf8').length > 0).toBe(true)
  })
})

test('canvas: double-click on the board adds a shape that is saved', async ({ win, otdo }) => {
  await win.locator('aside').getByTitle('New note').first().click()
  await win.getByRole('button', { name: 'Canvas Boxes & arrows' }).click()
  await win.getByPlaceholder('My canvas').fill('Board')
  await win.getByPlaceholder('My canvas').press('Enter')
  const nodes = () => JSON.parse(otdo.read('Board.canvas.json')).nodes?.length
  await expect.poll(() => otdo.files().includes('Board.canvas.json') && nodes()).toBe(1) // starts with a title box
  await expect(win.getByTitle('Add shape (B)')).toBeVisible()
  const main = await win.locator('main').boundingBox()
  await win.mouse.dblclick(main.x + main.width * 0.8, main.y + main.height * 0.8) // empty board area
  await win.keyboard.press('Escape')
  await win.keyboard.press('Meta+s')
  await expect.poll(nodes, { timeout: 8000 }).toBe(2)
})

test('canvas: connect tool links two shapes with an arrow', async ({ win, otdo }) => {
  await win.locator('aside').getByTitle('New note').first().click()
  await win.getByRole('button', { name: 'Canvas Boxes & arrows' }).click()
  await win.getByPlaceholder('My canvas').fill('Flow')
  await win.getByPlaceholder('My canvas').press('Enter')
  const canvas = () => JSON.parse(otdo.read('Flow.canvas.json'))
  await expect.poll(() => otdo.files().includes('Flow.canvas.json') && canvas().nodes?.length).toBe(1)
  await expect(win.getByTitle('Connect A → B (C)')).toBeVisible()
  const main = await win.locator('main').boundingBox()
  await win.mouse.dblclick(main.x + main.width * 0.8, main.y + main.height * 0.8)
  await win.keyboard.press('Escape')
  await expect(win.getByText('Double-click to edit')).toBeVisible()

  const center = async loc => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  const a = await center(win.locator('main').getByText('Flow', { exact: true }).last())
  const b = await center(win.getByText('Double-click to edit'))
  await win.getByTitle('Connect A → B (C)').click()
  await win.mouse.click(...a)
  await win.mouse.click(...b)
  await win.keyboard.press('Meta+s')
  await expect.poll(() => canvas().edges?.length, { timeout: 8000 }).toBe(1)
  const { nodes, edges } = canvas()
  const title = nodes.find(n => n.text === 'Flow')
  expect(edges[0].from).toBe(title.id)
  expect(edges[0].to).toBe(nodes.find(n => n.id !== title.id).id)
})

test('graph draws linked notes', async ({ win }) => {
  await nav(win, 'Graph')
  const graph = win.getByRole('img', { name: 'Note link graph' })
  await expect(graph).toBeVisible()
  await expect(graph.locator('text')).toContainText(['Alpha', 'Beta'])
  await expect(graph.locator('line, path').first()).toBeAttached()
  await win.getByLabel('Zoom in').click()
  await win.getByLabel('Fit to view').click()
})

test('completing a todo earns XP and shows a toast', async ({ win, otdo }) => {
  await openNote(win, 'Alpha')
  await win.locator(`[data-todo-id="${t.id}"]`).getByTitle('Change status').click()
  await win.locator(`[data-todo-id="${t.id}"]`).getByRole('menuitemradio', { name: 'Done' }).click()
  await expect(win.getByText(/\+\d+ XP/).first()).toBeVisible()
  await expect.poll(() => otdo.config().gamification?.totalXp ?? otdo.config().gamification?.xp).toBeGreaterThan(0)
})

test('pasting an image saves it under .otdo-assets', async ({ win, otdo }) => {
  await openNote(win, 'Beta')
  await focusLine(win, 'beta body')
  await win.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 20; c.height = 20
    c.getContext('2d').fillRect(0, 0, 20, 20)
    const blob = await new Promise(r => c.toBlob(r, 'image/png'))
    const dt = new DataTransfer()
    dt.items.add(new File([blob], 'shot.png', { type: 'image/png' }))
    document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  })
  await expect(win.locator('img[src^="data:image/png"]')).toHaveCount(1)
  await expect.poll(() => otdo.read('Beta.md')).toMatch(/\.otdo-assets\/[\w-]+\.png/)
})
