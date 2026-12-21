const { test, expect, note, openNote, focusLine } = require('./fixtures')

const nav = (win, label) => win.locator('nav[aria-label="App sections"]').getByRole('button', { name: label }).click()

test('settings: a toggle persists to the store', async ({ win, otdo }) => {
  await nav(win, 'Settings')
  const toggle = win.getByText('Line numbers', { exact: true })
    .locator('xpath=ancestor::*[.//*[@role="switch"]][1]').getByRole('switch')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect.poll(() => otdo.config().settings.editorLineNumbers).toBe(true)
})

test('canvas note is created as .canvas.json and opens the canvas editor', async ({ win, otdo }) => {
  await win.locator('aside').getByTitle('New note').first().click()
  await win.getByRole('button', { name: 'Canvas Boxes & arrows' }).click()
  await win.getByPlaceholder('My canvas').fill('Board')
  await win.getByPlaceholder('My canvas').press('Enter')
  await expect.poll(() => otdo.files()).toContain('Board.canvas.json')
  await expect(win.locator('[data-block-index]')).toHaveCount(0)
  await expect(win.locator('canvas, svg').first()).toBeVisible()
})

test.describe('images', () => {
  test.use({ seed: { notes: [note('Pics', 'first line\n')] } })

  test('dropping an image saves it under .otdo-assets and links it', async ({ win, otdo }) => {
    await openNote(win, 'Pics')
    await focusLine(win, 'first line')
    await win.evaluate(async () => {
      const c = document.createElement('canvas')
      c.width = 40; c.height = 30
      c.getContext('2d').fillRect(0, 0, 40, 30)
      const blob = await new Promise(r => c.toBlob(r, 'image/png'))
      const dt = new DataTransfer()
      dt.items.add(new File([blob], 'drop.png', { type: 'image/png' }))
      const target = document.querySelector('[data-block-index]')
      for (const type of ['dragover', 'drop']) target.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }))
    })
    await expect(win.locator('img[src^="data:image/png"]')).toHaveCount(1)
    await expect.poll(() => otdo.read('Pics.md')).toMatch(/!\[[^\]]*\]\(\.otdo-assets\/[\w-]+\.png\)/)
    expect(otdo.files().filter(f => f.startsWith('.otdo-assets/'))).toHaveLength(1)
  })
})

test.describe('dashboard', () => {
  test.use({ seed: { notes: [note('Alpha', 'Alpha body\n')] } })

  test('shows level and activity report', async ({ win }) => {
    await nav(win, 'Dashboard')
    await expect(win.locator('body')).toContainText(/Lv 1/)
    await expect(win.locator('body')).toContainText(/Activity/i)
  })
})
