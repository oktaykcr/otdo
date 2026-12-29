# OTDO - Claude Code Instructions

## Overview
OTDO is a desktop todo & note-taking app built with **React + Electron + Tailwind CSS**.
- Markdown notes (`.md`) and canvas notes (`.canvas.json`) on the filesystem under `notesPath`
- Soft-deleted notes in `notesPath/.otdo-trash` (retention configurable)
- Todos, settings, notifications, quick reminders, gamification in Electron `userData` via `electron-store`
- Dark only (no light mode), six color themes
- No auth/login/user profiles
- Google Drive, Telegram and Slack integrations are generic (user provides own credentials)

## Dev Commands
```bash
npm install               # Install dependencies
npm run dev               # Vite + Electron
npm run build             # Vite production + electron-builder (current platform)
npm run build:mac         # macOS signed build
npm run build:mac:unsigned  # macOS unsigned (local test)
npm run electron          # Electron against built dist
npm run icons:mac         # Generate all icon files from build/icon.svg
npm test                  # Self-checks + Playwright UI tests (local only; CI runs test:unit + vite build)
```

## UI tests
- `tests/e2e/*.spec.js` (Playwright `_electron`), entry `tests/e2e/launch.cjs`, fixtures in `tests/e2e/fixtures.js` (fresh temp profile per test; `seed`, `win`, `otdo`)
- Every new feature or bug fix gets a UI test in the matching spec; run `npm run test:ui` before committing
- `launch.cjs` records notifications (`otdo.notifications()`), answers file dialogs with `otdo.dialogAnswer(path)` and captures native popup menus (`otdo.menu()`, `otdo.clickMenu(label)`); nothing real pops up
- Sidebar / block drag & drop: `dragTo(src, dst, yFrac)` (synthetic HTML5 drag events)
- Seed options: `notes` (`folder`, `calendarDate`, `pinned`, `tags`, `deletedAt`), `folders` (empty), `todos`, `settings`, `files` (unindexed files), `store` (other store keys); use a fixture function (`seed: async ({}, use) => …`) for time-relative values
- Never use the system clipboard in tests (shared with the user / parallel workers): dispatch synthetic `paste` events
- Find the main window via `otdo.mainWindow(...)` (lowest window id), not by URL — a loading bubble/panel has an empty URL

## Architecture

### Process Model
- **Main process**: `electron/main.js` — fs I/O, electron-store, notifications, reminder timers (wall-clock), OAuth callback, dock badge
- **Preload**: `electron/preload.js` — exposes `window.api` via contextBridge
- **Renderer**: `src/` — React SPA (HashRouter)

### Routes
| Path | Page |
|------|------|
| `/` | EditorPage (block/canvas editor, tabs, split) |
| `/dashboard` | DashboardPage (stats, XP, activity report daily/monthly/yearly + full-year export, merge todos) |
| `/todos/:filter` | TodoListPage (temporary list from a dashboard card; filters in `TODO_FILTERS`) |
| `#/quick` | QuickAddWindow (separate always-on-top window, rendered by `main.jsx` instead of App) |
| `/notifications` | NotificationsPage (active reminders + history) |
| `/graph` | GraphPage (`@mention` note graph) |
| `/help` | HelpPage (XP, shortcuts, remind examples) |
| `/settings` | SettingsPage (appearance, editor, notifications, storage, Drive, Telegram, Slack) |

### State Management (Zustand)
- `src/store/noteStore.js` — notes (`type`: markdown\|canvas), folders, tabs/split, drafts, note reminders, trash
- `src/store/todoStore.js` — todos CRUD + reminder sync
- `src/store/settingsStore.js` — theme, editor, reminder sound, trash retention, paths, integrations
- `src/store/notificationStore.js` — notification history + active reminder list
- `src/store/quickReminderStore.js` — standalone quick reminders
- `src/store/gamificationStore.js` — XP, level, streak, titles, toasts

### IPC API (`window.api`)
```js
window.api.store.get/set/delete/getAll
window.api.fs.readFile/writeFile/listDir/mkdir/deleteFile/exists/rename
// writeFile/readFile(path, …, { encoding: 'base64' }) for binary files
window.api.dialog.openDirectory()
window.api.dialog.saveFile(opts)
window.api.notify(title, body)
window.api.onNotificationPush(cb)
window.api.onReminderExpired(cb)
window.api.reminder.schedule(id, config)
window.api.reminder.cancel(id)
window.api.reminder.list()
window.api.reminder.previewSound(sound)
window.api.oauth.googleDriveConnect(creds)
window.api.oauth.googleDriveCancel()
window.api.dock.setBadge(count)
window.api.slack.listTodos(token, cursor)
window.api.shell.openExternal(url)
window.api.quickAdd.configure/ready/onRequest        // main window
window.api.quickAdd.onMode/open/close/openMain/menu/moveTo/dragEnd/submit/today/setStatus  // quick window
window.api.platform / isElectron
```

### Services
- `src/services/exporter.js` — HTML/PDF/PNG/JPG/MD export (html2canvas + jsPDF)
- `src/services/googleDrive.js` — Generic OAuth2 + Drive API
- `src/services/telegram.js` — Bot API send + polling + command handler
- `src/services/slack.js` — Slack to-dos ("Later") → today's note, 1 min polling

### Important libs
- `src/lib/noteTrash.js` — soft delete paths, retention, purge helpers
- `src/lib/noteCanvas.js` / `canvasExport.js` — canvas model + export
- `src/lib/reminderSchedule.js` (+ `electron/reminderSchedule.js`) — next fire date
- `src/lib/reminderSounds.js` — macOS sound options
- `src/lib/noteReminders.js` / `quickReminders.js` / `remindCommandParser.js`
- `src/lib/gamification.js` — XP rules, titles
- `src/lib/noteGraph.js` — mention graph
- `src/lib/driveSync.js` / `driveAuth.js` — Drive sync helpers

## Design Tokens
Themes: palettes are CSS variables in `src/index.css` (`[data-theme]`, RGB channels), ids in `src/lib/themes.js`, launch window color in `THEME_BG` (`electron/main.js`). Use Tailwind tokens or `rgb(var(--c-accent))`, never hardcoded hex, for UI chrome. Quick windows get the theme via localStorage `otdo-theme` (storage event). Default theme (`dark` = Midnight):
```
bg-primary:    #0F172A   (main background)
bg-surface:    #1E293B   (cards/panels)
bg-surface2:   #2D3748   (elevated/hover)
border:        #334155
text:          #F1F5F9
text-muted:    #94A3B8
text-faint:    #64748B
accent:        #6366F1   (indigo)
tag-important: #EF4444
tag-warning:   #F59E0B
tag-info:      #3B82F6
tag-temp:      #64748B
```

## Key Files
```
electron/main.js                 Main process (IPC, reminders, OAuth, dock)
electron/preload.js              contextBridge API
electron/reminderNotify.js       Desktop notification + macOS sound
electron/reminderSchedule.js     computeNextReminderDate (main)
electron/googleOAuth.js          Local OAuth callback server
src/App.jsx                      Router + store init + Telegram polling
src/index.css                    Tailwind base + editor overrides
src/components/layout/           AppLayout, Sidebar (+ Trash), CommandPalette, calendar
src/components/editor/           EditorPage, BlockEditor, tabs/split, SlashMenu, tags
src/components/canvas/           CanvasEditor, CanvasExportModal
src/components/todos/            TodoBlock UI, ReminderForm, TodoDetail
src/components/notes/            NewNoteModal, ExportModal, FolderTree
src/components/dashboard/        DashboardPage, XP, activity report
src/components/notifications/    NotificationsPage
src/components/graph/            GraphPage, NoteGraphCanvas
src/components/help/             HelpPage
src/components/settings/         SettingsPage + setup guides
src/components/common/           Modal, ColorTag, XpToastStack, …
src/store/                       note/todo/settings/notification/quickReminder/gamification
src/services/                    exporter, googleDrive, telegram, slack
src/lib/                         blocks, trash, canvas, reminders, gamification, …
tailwind.config.js               Custom design tokens
```

## Color Tags / Labels
| Tag | Color | Use |
|-----|-------|-----|
| important | `#EF4444` | Critical items |
| warning | `#F59E0B` | Attention needed |
| info | `#3B82F6` | Reference/FYI |
| temp | `#64748B` | Temporary/draft |

Free-form `#tags` on notes are separate from these color labels.

## Notes & Trash
- Note types: `markdown` (`.md`) and `canvas` (`.canvas.json`)
- Delete → soft delete (`deletedAt` + move under `.otdo-trash`); restore / permanent delete / empty trash in Sidebar
- Retention: settings `trashRetentionDays` (7|14|30|60, default 14); `purgeExpiredTrash` on init
- Todo blocks in markdown link via `<!--todo:uuid-->`
- Pasted images: `src/lib/noteImages.js` saves to `notesPath/.otdo-assets/<uuid>.<ext>`; image block = `![alt](.otdo-assets/…)` line; only that folder is read back (base64 via `fs.readFile(path, { encoding: 'base64' })`)
- `noteStore.writeNoteContent` / `appendToNote` change a note without opening it; open editors reload via `noteRevs`
- Carry-over: `findCarryOverTodos` / `carryOverTodos` move open todos from earlier day notes into today's (`CarryOverBanner`)
- Daily notes in the sidebar: the root `calendar` folder renders as `DailyNotes` (`groupDailyNotes` / `dailyNoteLabel` in `lib/calendarNotes.js`; view only, files stay flat); open state in setting `sidebarDailyOpen`
- Repeating todos: `todo.recurrence` (daily|weekly|monthly); completing one runs `todoStore.spawnNextOccurrence` → `noteStore.placeRecurringTodo`
- Quick-add dates: `src/lib/todoNaturalDate.js` (`parseTodoText`; self-check `node scripts/check-natural-dates.mjs`)
- Backlinks: `NoteBacklinks` under each note (`findBacklinks` in `lib/noteMentions.js`)
- Version history: `lib/noteHistory.js` `snapshotNoteVersion` runs before `saveNoteLocal` / `writeNoteContent` write a file → `notesPath/.otdo-history/<noteId>/<ms>.md` (≤1 per 10 min, 50 kept, deleted with the note); `NoteHistoryModal` restores; self-check `node scripts/check-note-history.mjs`
- Debug log: bottom-right bug button (`common/DebugLog`) shows `userData/errors.txt` (errors + quick-add requests, never the typed text)
- UI chrome: no separate mac titlebar band; headers use `.drag-region` (traffic lights at y=19 in `main.js`). Sidebar nav = icon strip `nav[aria-label="App sections"]`. Editor toolbar overflow = `common/MenuButton`; todo badges = `common/BadgeMenu`
- Undo toast: `store/undoToastStore` + `common/UndoToast`; todo header delete / move pass `{ message, before }` to `onDelete` → `BlockEditor.deleteBlock` reinserts the block
- First run: `editor/WelcomeCard` (`needsWelcome`) in an empty tab; new markdown notes start empty (`defaultNoteContent`)
- Block ops: `lib/blockOps.js` (move / duplicate / indent / heading folds / smart URL paste; self-check `node scripts/check-block-ops.mjs`). BlockEditor gutter = ⠿ handle (`common/MenuButton`, draggable, MIME `application/x-otdo-blocks`) + fold arrow; ⌥↑↓ / ⌘D / Tab on selection in its capture keydown; moves & folds disabled when the todo filter/sort reorders blocks. Folds in localStorage `otdo-folds-<noteId>` (keyed by heading text). `editor/NoteOutline` → `blockApiRef.reveal(idx)`
- Callout block: `type: 'callout'`, `variant` info|tip|warning|danger, markdown `> [!variant] text` (one line)
- Slash menu recents: localStorage `otdo-slash-recent` (3)
- Recent notes: `lib/recentNotes.js` (pushed in `openNote`) sort the command palette
- Links: `lib/noteLinks.js` (`extractLinks` / `collectLinks` / `filterLinks`, self-check `node scripts/check-note-links.mjs`) derives them from note text (nothing stored per link); open counts live in store `linkOpens`, written by main's `openExternal`; quick panel Links tab = `quick:links`; palette ↵ opens, ⌘↵ goes to the note
- Upcoming: `/todos/upcoming` (`TODO_FILTERS.upcoming`, `groupByDay`), sidebar link
- Find & replace: floating `EditorSearchBar` (⌘F, ⌘⌥F); options in `store/editorSearchStore.js`, matching in `lib/editorSearch.js` (`compileSearch` / `findRanges`, self-check `node scripts/check-editor-search.mjs`); replace fires `otdo:replace`, handled by the active `EditorPane` through undo history; palette full-text hits fire `otdo:find`
- Quick add (bubble / global shortcut): quick window → `quick:submit|today|setStatus` → main `requestMain` (held until the main renderer is ready) → `quick:request` → `src/lib/quickAdd.js` `handleQuickRequest` (serialized) → `quick:response` back to the quick window

## Todo Status Flow
`pending` → `in-progress` → `done` (or `cancelled`)
Status controls live on the embedded TodoBlock / TodoDetail in the editor.

## Reminders
Three scopes: **todo**, **note** (`note:{id}`), **quick** (`quick:{id}`).
Types: `once | hourly | daily | weekly | monthly`.
- Scheduled in main via `setTimeout`, keyed by generation to avoid stale callbacks
- Wall-clock gate: early App Nap/sleep wakes re-arm instead of notifying
- Recalibrate on `powerMonitor` resume/unlock and `browser-window-focus`
- App must be open; on startup stores re-`schedule` enabled reminders
- Optional Telegram; macOS sound from settings (`reminderSound`) + `previewSound`
- Once reminders emit `reminder:expired` → renderer disables them

## Gamification
XP in `gamificationStore` (electron-store key `gamification`).
Earn XP: todo complete (+high / +on-time), in-progress, note create, char milestones, pin, folder, reminder set, daily streak.
Titles: Novice → Legend. Dashboard + sidebar level bar; `XpToastStack` for +XP / level-up toasts.

## Google Drive Integration
Generic OAuth2 — user provides Client ID / Secret from their Google Cloud project.
Tokens stored after connect; notes with `cloudSync: true` sync to configured Drive folder.
Supports `.md` + `.canvas.json`; Import from Drive folder; Local ↔ Drive move.

## Telegram Integration
Generic Bot API — user Bot Token (@BotFather) + Chat ID.
Used for reminder delivery + commands (not note/Drive sync).
Commands: `/list`, `/today`, `/search <q>`, `/help`.
Polling ~5s while app is open and bot is connected.

## Slack Integration
User's own Slack app, User OAuth Token (`xoxp-`, scope `todos:read`). `todos.list` (not `stars.list`, which no longer sees new saves), called from main (`slack:listTodos`, CORS).
One-way: pending to-dos created after connect (`slackSince`) → `quickAdd.addSlackTodo` (same queue as quick add); imported ids in store key `slackImported`.
UI tests stub `fetch` for slack.com in `launch.cjs` (`global.__otdoSlack`).

## Docs
- `README.md` — English project/developer overview
- `USER_GUIDE.md` — Turkish end-user guide
