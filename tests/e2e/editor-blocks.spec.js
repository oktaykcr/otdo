const { test, expect, note, openNote, lines, row, focusLine, save } = require('./fixtures')

const DOC = note('Doc', '# Doc\n## Alpha\nalpha body\n- item one\n- item two\n## Beta\nbeta body\n> [!warning] Careful here\n')
const file = otdo => otdo.read('Doc.md')

test.use({ seed: { notes: [DOC] } })
test.beforeEach(async ({ win }) => openNote(win, 'Doc'))

test('typing autosaves to the .md file', async ({ win, otdo }) => {
  await focusLine(win, 'beta body')
  await win.keyboard.type(' typed')
  await expect.poll(() => file(otdo), { timeout: 5000 }).toContain('beta body typed\n')
})

test('callout renders, icon cycles variant, saved as > [!variant]', async ({ win, otdo }) => {
  await expect(win.getByLabel('Warning callout, change type')).toBeVisible()
  await win.getByLabel('Warning callout, change type').click()
  await expect(win.getByLabel('Danger callout, change type')).toBeVisible()
  await save(win)
  await expect.poll(() => file(otdo)).toContain('> [!danger] Careful here')
})

test('⌥↓ / ⌥↑ move a line and keep the caret', async ({ win }) => {
  await focusLine(win, 'alpha body', 3)
  await win.keyboard.press('Alt+ArrowDown')
  await expect.poll(async () => { const v = await lines(win); return v.indexOf('item one') < v.indexOf('alpha body') }).toBe(true)
  await expect.poll(() => win.evaluate(() => [document.activeElement.value, document.activeElement.selectionStart])).toEqual(['alpha body', 3])
  await win.keyboard.press('Alt+ArrowUp')
  await expect.poll(async () => { const v = await lines(win); return v.indexOf('alpha body') < v.indexOf('item one') }).toBe(true)
})

test('⌘D duplicates a line, ⌘Z undoes it', async ({ win }) => {
  await focusLine(win, 'alpha body')
  await win.keyboard.press('Meta+d')
  await expect.poll(async () => (await lines(win)).filter(x => x === 'alpha body').length).toBe(2)
  await win.keyboard.press('Meta+z')
  await expect.poll(async () => (await lines(win)).filter(x => x === 'alpha body').length).toBe(1)
})

test('multi-line selection: Tab / ⇧Tab indent, ⌥↑ moves, ⌘D duplicates', async ({ win, otdo }) => {
  await focusLine(win, 'item one')
  await (await row(win, 'item two')).click({ modifiers: ['Shift'], position: { x: 4, y: 8 } })
  await expect(win.locator('[data-block].bg-accent\\/25')).toHaveCount(2)
  await win.keyboard.press('Tab')
  await save(win)
  await expect.poll(() => file(otdo)).toContain('  - item one\n  - item two')
  await win.keyboard.press('Shift+Tab')
  await save(win)
  await expect.poll(() => file(otdo)).toContain('\n- item one\n- item two')
  await win.keyboard.press('Alt+ArrowUp')
  await save(win)
  await expect.poll(() => file(otdo)).toContain('## Alpha\n- item one\n- item two\nalpha body')
  await expect(win.locator('[data-block].bg-accent\\/25')).toHaveCount(2)
  await win.keyboard.press('Meta+d')
  await save(win)
  await expect.poll(() => file(otdo)).toContain('- item one\n- item two\n- item one\n- item two')
})

test('heading fold hides its section and is remembered', async ({ win }) => {
  const alpha = await row(win, 'Alpha')
  await alpha.hover()
  await alpha.locator('[aria-label$="section"]').click()
  const v = await lines(win)
  expect(v).not.toContain('alpha body')
  expect(v).not.toContain('item one')
  expect(v).toContain('Beta')
  expect(await win.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('otdo-folds-')).map(k => localStorage[k]))).toEqual(['["h2:Alpha"]'])
  await alpha.locator('[aria-label$="section"]').click()
  await expect.poll(() => lines(win)).toContain('alpha body')
})

test('outline lists headings and jumps to them', async ({ win }) => {
  const outline = win.locator('nav[aria-label=Outline]')
  await expect(outline.getByRole('button')).toHaveText(['Doc', 'Alpha', 'Beta'])
  await outline.getByRole('button', { name: 'Beta' }).click()
  await expect.poll(() => win.evaluate(() => document.activeElement.value)).toBe('Beta')
})

test('pasting a URL over a selection makes a markdown link', async ({ win }) => {
  await focusLine(win, 'beta body', 5, 9)
  // Synthetic paste: the real clipboard is shared with the user and with parallel test runs.
  await win.evaluate(() => {
    const dt = new DataTransfer()
    dt.setData('text/plain', 'https://example.com/docs')
    document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  })
  await expect.poll(() => lines(win)).toContain('beta [body](https://example.com/docs)')
})

test('slash menu: Callout command, recents group on top', async ({ win }) => {
  await win.evaluate(() => localStorage.removeItem('otdo-slash-recent'))
  await focusLine(win, 'Careful here')
  await win.keyboard.press('Enter')
  await expect.poll(() => win.evaluate(() => document.activeElement.value)).toBe('')
  await win.keyboard.type('/')
  await win.locator('[data-slash-idx]', { hasText: /^Callout/ }).first().dispatchEvent('mousedown')
  await win.keyboard.type('Tip box')
  await expect(win.getByLabel('Info callout, change type')).toBeVisible()
  await win.keyboard.press('Enter')
  await expect.poll(() => win.evaluate(() => document.activeElement.value)).toBe('')
  await win.keyboard.type('/')
  await expect(win.locator('[data-slash-idx]').first()).toContainText('Callout')
  await expect(win.getByText('Recent', { exact: true })).toBeVisible()
  await win.keyboard.press('Escape')
})

test('block handle menu: Turn into Heading 3', async ({ win, otdo }) => {
  const r = await row(win, 'beta body')
  await r.hover()
  await r.locator('[data-block-handle]').click()
  for (const item of ['Duplicate', 'Copy text', 'Delete']) await expect(win.getByRole('menuitem', { name: new RegExp(item) })).toBeVisible()
  await win.getByRole('menuitem', { name: /^Heading 3/ }).click()
  await save(win)
  await expect.poll(() => file(otdo)).toContain('### beta body')
})

test('drag handle reorders blocks', async ({ win, otdo }) => {
  const moved = await win.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-block-index]')]
    const src = rows.find(r => r.querySelector('textarea')?.value === 'alpha body')
    const dst = rows.find(r => r.querySelector('textarea')?.value === 'Alpha')
    const dt = new DataTransfer()
    src.querySelector('[data-block-handle]').dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }))
    const rc = dst.getBoundingClientRect()
    for (const type of ['dragover', 'drop']) {
      dst.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: rc.left + 20, clientY: rc.top + 2 }))
    }
    return dt.types.includes('application/x-otdo-blocks')
  })
  expect(moved).toBe(true)
  await save(win)
  await expect.poll(() => file(otdo).startsWith('# Doc\nalpha body\n## Alpha\n')).toBe(true)
})

test.describe('focus right after opening a note', () => {
  test.use({ seed: { notes: [DOC, note('Other', 'other line\n')] } })

  test('focusing another line while the first line\'s focus is pending does not ping-pong', async ({ win }) => {
    await win.locator('aside').getByText('Other', { exact: true }).click()
    // Open Doc and, in the same frame its lines appear, focus line 3 — before the first line's focus frame runs.
    const moves = await win.evaluate(async () => {
      let calls = 0
      const orig = HTMLTextAreaElement.prototype.setSelectionRange
      HTMLTextAreaElement.prototype.setSelectionRange = function (...a) { calls++; return orig.apply(this, a) }
      const row = [...document.querySelectorAll('aside *')].find(e => e.children.length === 0 && e.textContent === 'Doc')
      await new Promise(resolve => {
        const obs = new MutationObserver(() => {
          const ta = [...document.querySelectorAll('[data-block-index] textarea')].find(t => t.value === 'alpha body')
          if (ta) { obs.disconnect(); ta.focus(); resolve() }
        })
        obs.observe(document.body, { childList: true, subtree: true })
        row.click()
      })
      await new Promise(r => setTimeout(r, 1000))
      HTMLTextAreaElement.prototype.setSelectionRange = orig
      return { calls, active: document.activeElement?.value }
    })
    expect(moves.calls, 'caret moves in 1 s').toBeLessThan(10)
    expect(moves.active).toBe('alpha body')
  })
})
