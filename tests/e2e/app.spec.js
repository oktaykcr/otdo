const { test, expect, note, lines } = require('./fixtures')

test.describe('first run', () => {
  test('welcome card, then today\'s note opens empty', async ({ win }) => {
    await expect(win.getByText('Welcome to OTDO')).toBeVisible()
    await win.getByRole('button', { name: "Open today's note" }).click()
    await expect(win.getByText('Welcome to OTDO')).toHaveCount(0)
    await expect.poll(() => lines(win)).toEqual([''])
  })
})

test.describe('navigation', () => {
  test.use({ seed: { notes: [note('Alpha', 'Alpha body\n')] } })

  test('sidebar sections open their pages', async ({ win }) => {
    const nav = win.locator('nav[aria-label="App sections"]')
    await expect(nav.getByRole('button')).toHaveCount(6)
    for (const [label, text] of [
      ['Dashboard', /Level/],
      ['Upcoming', /Upcoming/],
      ['Notifications', /Notifications/],
      ['Graph', /Graph/],
      ['Help', /Keyboard shortcuts/],
      ['Settings', /Appearance/],
    ]) {
      await nav.getByRole('button', { name: label }).click()
      await expect(nav.getByRole('button', { name: label })).toHaveAttribute('aria-current', 'page')
      await expect(win.locator('body')).toContainText(text)
    }
  })
})
