/**
 * Slack to-dos ("Later") → today's note. The user brings their own app token (todos:read).
 * stars.list no longer reflects new saves; todos.list is the method that does.
 */
import { addSlackTodo } from '../lib/quickAdd'

const POLL_MS = 60_000

// To-dos created at/after `since` (unix seconds); older ones were saved before connecting.
async function syncOnce(token, since, stopped) {
  const fresh = []
  let cursor
  do {
    const data = await window.api.slack.listTodos(token, cursor)
    if (!data.ok) throw new Error(data.error)
    fresh.push(...data.todos.filter(t => t.date_created >= since))
    cursor = data.todos.at(-1)?.date_created >= since ? data.response_metadata?.next_cursor : ''
  } while (cursor)
  for (const item of fresh.reverse()) {
    if (stopped()) return
    await addSlackTodo(item)
  }
}

/** Polls now and every minute; returns a stop function. */
export function startSlackSync(token, since) {
  let stopped = false
  let lastError = ''
  const run = () => syncOnce(token, since, () => stopped).then(() => { lastError = '' }, err => {
    if (err.message === lastError) return // don't fill the debug log every minute
    lastError = err.message
    console.error('[OTDO] Slack sync failed:', err)
    window.api.log.error(`Slack sync failed: ${err.message}`)
  })
  run()
  const timer = setInterval(run, POLL_MS)
  return () => { stopped = true; clearInterval(timer) }
}
