const { test, expect } = require('./fixtures')

const bodyBg = w => w.evaluate(() => getComputedStyle(document.body).backgroundColor)
const varOf = (w, name) => w.evaluate(n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)
const hex = rgb => '#' + rgb.match(/\d+/g).map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase()
const windowBg = otdo => otdo.mainWindow('getBackgroundColor')

test.describe('picking a theme', () => {
  test.use({ seed: { settings: { quickBubbleEnabled: true } } })

  test('recolors every window at once and is saved', async ({ win, otdo }) => {
    const bubble = await otdo.window('#/quick/bubble')
    expect(await bodyBg(win)).toBe('rgb(15, 23, 42)') // the original look stays the default
    await win.locator('nav[aria-label="App sections"]').getByRole('button', { name: 'Settings' }).click()
    const group = win.getByRole('radiogroup', { name: 'Theme' })
    await expect(group.getByRole('radio', { name: 'Midnight' })).toBeChecked()

    const seen = new Set([await bodyBg(win)])
    for (const name of ['Graphite', 'Ocean', 'Forest', 'Plum', 'Ember']) {
      await group.getByRole('radio', { name }).click()
      await expect(group.getByRole('radio', { name })).toBeChecked()
      await expect.poll(async () => seen.has(await bodyBg(win))).toBe(false)
      seen.add(await bodyBg(win))
      await expect.poll(() => varOf(bubble, '--c-accent')).toBe(await varOf(win, '--c-accent'))
      await expect.poll(() => otdo.config().settings.theme).toBe(name.toLowerCase())
    }

    await win.reload()
    await win.locator('nav[aria-label="App sections"]').waitFor()
    expect(await varOf(win, '--c-primary')).toBe('27 19 16')
  })
})

for (const theme of ['dark', 'graphite', 'ocean', 'forest', 'plum', 'ember']) {
  test.describe(`saved theme ${theme}`, () => {
    test.use({ seed: { settings: { theme } } })
    test('is applied on launch, window background included', async ({ win, otdo }) => {
      await expect(win.locator('html')).toHaveAttribute('data-theme', theme)
      expect((await windowBg(otdo)).toUpperCase()).toBe(hex(await bodyBg(win)))
    })
  })
}

test.describe('unknown theme in settings', () => {
  test.use({ seed: { settings: { theme: 'nope' } } })
  test('falls back to the default', async ({ win }) => {
    await expect(win.locator('html')).toHaveAttribute('data-theme', 'dark')
  })
})
