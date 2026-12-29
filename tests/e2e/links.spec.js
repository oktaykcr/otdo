const { test, expect } = require('./fixtures')

const many = Array.from({ length: 1000 }, (_, i) => `- [Page ${i}](https://site.test/p${i})`).join('\n')

test.use({
  seed: {
    settings: { quickBubbleEnabled: true },
    notes: [
      { id: 'work', name: 'Work', body: '[Team board](https://board.test/x)\nsee https://docs.test/guide.\n' },
      { id: 'big', name: 'Big', body: `${many}\n` },
    ],
  },
})

async function openPanel(otdo) {
  await otdo.mainWindow('close')
  const bubble = await otdo.window('#/quick/bubble')
  await bubble.getByRole('button').click()
  const panel = await otdo.window('#/quick/panel')
  await expect(panel.locator('textarea')).toBeVisible() // keys pressed before the first render are lost
  return panel
}

test('quick panel: search 1000+ note links, open with the keyboard, most opened comes first', async ({ win, otdo }) => {
  const panel = await openPanel(otdo)
  await panel.keyboard.press('ControlOrMeta+4')
  const search = panel.getByLabel('Search links')
  await expect(search).toBeFocused()
  await expect(search).toHaveAttribute('placeholder', 'Search 1002 links…')
  await expect(panel.getByRole('option')).toHaveCount(50)
  console.log(otdo.read('../userData/errors.txt').match(/links: ok in \d+ ms/)?.[0])
  await panel.keyboard.type('docs guide')
  await expect(panel.getByRole('option')).toHaveCount(1)
  await panel.keyboard.press('Enter')
  await expect.poll(() => otdo.opened()).toEqual(['https://docs.test/guide'])

  await (await otdo.window('#/quick/bubble')).getByRole('button').click()
  await expect(search).toHaveValue('')
  await expect(panel.getByRole('option').first()).toContainText('docs.test/guide')
})

test('command palette opens a link, or its note with Cmd+Enter', async ({ win, otdo }) => {
  const search = win.getByPlaceholder(/Search notes and their text/)
  await win.keyboard.press('ControlOrMeta+Shift+P')
  await search.fill('board.test')
  await expect(win.getByRole('button', { name: /Team board.*link/ })).toBeVisible()
  await win.keyboard.press('Enter')
  await expect.poll(() => otdo.opened()).toEqual(['https://board.test/x'])

  await win.keyboard.press('ControlOrMeta+Shift+P')
  await search.fill('board.test')
  await expect(win.getByRole('button', { name: /Team board.*link/ })).toBeVisible()
  await win.keyboard.press('ControlOrMeta+Enter')
  await expect(win.getByText('see https://docs.test/guide.')).toBeVisible() // the Work note opened
  expect(await otdo.opened()).toHaveLength(1)
})
