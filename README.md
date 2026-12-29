<p align="center"><img src="build/icon.png" width="128" alt="OTDO icon"></p>

<h1 align="center">OTDO</h1>

OTDO is a desktop **todo & note-taking** app built with **React + Electron + Tailwind CSS**. It combines a Notion-style block editor, **canvas diagram notes**, tabbed/split views, local + Google Drive storage, embedded tasks, layered reminders, Dashboard/XP, Telegram, Slack, and Google Drive integrations.

> **User guide:** For day-to-day usage, shortcuts, and integration setup, see [`USER_GUIDE.md`](./USER_GUIDE.md) (Turkish).

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/editor.png" alt="Block editor with embedded todos"><br><sub><b>Block editor</b> — headings, lists, code, <code>@mentions</code>, <code>#tags</code>, embedded todos with priority, status and due date</sub></td>
    <td width="50%"><img src="docs/screenshots/canvas.png" alt="Canvas note"><br><sub><b>Canvas notes</b> — shapes and arrows for diagrams, exported as PNG / JPG / JSON</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/search.png" alt="Search highlighting"><br><sub><b>Search</b> — matches highlighted inside block text and todo title / description</sub></td>
    <td width="50%"><img src="docs/screenshots/split.png" alt="Split view with tabs"><br><sub><b>Tabs &amp; split view</b> — several notes side by side, pinned tabs, context menu</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/palette.png" alt="Command palette"><br><sub><b>Command palette</b> — open notes, search note text, create notes, set a quick reminder (<code>⌘⇧P</code>); links saved in your notes open right from here</sub></td>
    <td width="50%"><img src="docs/screenshots/dashboard.png" alt="Dashboard"><br><sub><b>Dashboard</b> — XP, level, streak, todo status and deadlines</sub></td>
  </tr>
</table>

### Color themes

Six dark tones in **Settings → Appearance**; the logo, floating icon and quick-add panel follow the theme.

<img src="docs/screenshots/themes.png" alt="The six color themes: Midnight, Graphite, Ocean, Forest, Plum, Ember">

## Feature tour

<table>
  <tr>
    <td width="50%"><img src="docs/gifs/quick-add.gif" alt="Quick add from the floating icon"><br><sub><b>Quick add</b> — always-on-top OTDO icon (or a global shortcut) adds a todo or note line to today's note from any app; the <i>Today</i> tab ticks off today's todos, the <i>Links</i> tab opens links saved in your notes</sub></td>
    <td width="50%"><img src="docs/gifs/dashboard-todos.gif" alt="Dashboard card opens a todo list"><br><sub><b>Dashboard → todo list</b> — click Due today / High priority / Overdue, change status, jump to the note</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/gifs/move-todo.gif" alt="Move a todo to another note"><br><sub><b>Move to note</b> — move a todo with its status, dates and reminder into another note</sub></td>
    <td width="50%"><img src="docs/gifs/merge-todos.gif" alt="Merge todos into one note"><br><sub><b>Merge todos</b> — collect todos of day notes, all notes or selected notes into one linked note</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/gifs/paste-image.gif" alt="Paste an image into a note"><br><sub><b>Paste images</b> — paste or drop a screenshot or image straight into a note; it is saved next to your notes</sub></td>
    <td width="50%"><img src="docs/gifs/yearly-report.gif" alt="Yearly activity report"><br><sub><b>Activity report</b> — daily / monthly / yearly todo activity, CSV / Markdown and full-year export</sub></td>
  </tr>
</table>

## Features

### Notes & editor
- **Two note types** — **Note** (markdown / block editor) and **Canvas** (shapes + arrows, `.canvas.json`)
- **Block editor** — Paragraph, headings (H1–H3), lists, quote, callout, code, table, divider, link, todo; `/today` `/date` `/time` inserts
- **Paste or drop images** — `⌘V` / `Ctrl+V` an image (screenshot, copied picture) or drag image files onto a note; it is stored as a file in `<notes folder>/.otdo-assets/` and linked with standard markdown `![](.otdo-assets/….png)`
- **Slash commands** — `/` to insert blocks (your 3 most recent commands are listed first); todos support priority, due date, and reminder form
- **Block handle** — hover a line for the ⠿ handle: drag it to reorder (drags the selected lines when the line is in a selection), click it for *Turn into* (text / headings / lists / quote / callout), *Duplicate*, *Move up/down*, *Copy text*, *Delete* (with undo). `⌥↑` / `⌥↓` move the line or selected lines, `⌘D` duplicates them, `Tab` / `⇧Tab` indent all selected list lines
- **Collapsible headings & outline** — the arrow beside a heading folds its section (until the next heading of the same or higher level; remembered per note); wide windows show a heading outline at the right, click to jump
- **Callouts** — `> [!info]`, `> [!tip]`, `> [!warning]`, `> [!danger]` lines render as coloured boxes (`/callout`); click the icon to change the type
- **Smart URL paste** — pasting a URL over selected text makes `[text](url)`; pasting it elsewhere makes a link labelled with the address
- **Inline formatting** — Bold, italic, strikethrough, code, color, link; floating toolbar + shortcuts (`⌘B` / `⌘I` / `⌘K` …)
- **Note mentions** — `@` to link other notes; edges appear in Graph
- **#tags** — Free-form tags via NoteTagsBar; *Add tag* searches the tags of all notes (most used first) and creates a new one when nothing matches; used in search and command palette
- **Pin & appearance** — Sidebar pin order; icon + color labels (Important / Warning / Info / Temp)
- **Tabs & split** — Multiple tabs, split right/down, tab pin, context menu
- **Source view** — Raw markdown panel (markdown notes only), in the toolbar's **⋯** menu with select / copy / remove lines (removing a whole note asks first) and Export
- **Compact chrome** — Toolbar sits in the window title row (drag it to move the window), sidebar sections are an icon strip at the bottom, status bar shows *Edited … ago* and the word count (details on hover); new notes start empty instead of repeating the name as a heading
- **Undo toast** — Deleting or moving a todo from its header shows an *Undo* toast for 6 s
- **Welcome card** — First run shows three steps: choose notes folder, open today's note, quick-add shortcut
- **Tabs** — `⌘1`…`⌘8` / `Ctrl+1`…`8` jump to a tab, `⌘9` to the last one
- **Find & replace** — `⌘F` / `Ctrl+F` (or the search icon) opens a VS Code style find box over the editor; `⌘⌥F` / `Ctrl+H` adds the replace row. Match case / whole word / **regex** toggles (`⌥C` `⌥W` `⌥R`), Enter / Shift+Enter move between matches, **Replace** and **Replace all** (`⌘↵`, regex groups `$1` work), undo with `⌘Z`; covers block text, table cells and todo title / description
- **Todo filter / sort** — Status filter and Priority / Due / Created sort
- **Command palette** — Recently opened notes first, open notes, search **inside note text** (opens the note with the find box on the match), New Local/Drive Note, **quick reminder** (`remind` / `hatırlat`)
- **Autosave** — Configurable delay for local + Drive
- **Folder tree** — Local / Drive sections, drag-and-drop reorder, nested folders; deleting a folder moves its notes to Trash and removes the (now empty) folder from disk
- **Notes folder scan** — Existing `.md` / `.canvas.json` files under the Notes Folder Path are picked up on every launch; **Sync from folder** in Settings → Local Storage does it on demand
- **Trash** — Soft delete to `.otdo-trash`; restore, permanent delete, empty trash; retention 7–60 days
- **Calendar notes** — Journal notes from the sidebar calendar (`calendar` folder), listed in the sidebar as *Daily notes*: the last 7 days on top, older ones under collapsed months; right-click a day in the calendar to delete, rename or move its note; today's note offers to **move unfinished todos** from earlier day notes into it
- **Graph** — `@mention` relationship map (zoom / pan / fit)
- **Backlinks** — *Linked from* list under each note shows the notes that `@mention` it, with the line, click to open
- **Version history** — The history icon in the toolbar lists earlier versions of a note (kept on save, at most every 10 minutes, last 50); preview and restore, the current text is kept as a version first
- **Export** — Markdown: HTML, PDF, PNG, JPG, MD · Canvas: PNG, JPG, JSON

### Canvas
- Shapes: rounded, rectangle, ellipse, diamond, parallelogram
- Connection arrows: one-way / two-way / none; connection color
- Font size S–XL; pan / zoom / fit; PNG/JPG/JSON export

### Tasks (Todos)
- **Embedded todo blocks** — Tasks inside notes; linked via `todoId` in markdown
- **Status** — `pending` → `in-progress` → `done` / `cancelled`
- **Priority** — `high`, `medium`, `low`
- **Quick controls** — Priority and status badges in the todo header open a menu to change them, and *Move to note* / *Delete* icons sit next to them, all without expanding the todo
- **Dates** — Start, Due, Cancel
- **Repeating todos** — Repeat daily / weekly / monthly (Todo options → Schedule → Repeat); completing one adds the next copy with the next due date to that day's note
- **Upcoming** — Sidebar → *Upcoming* lists overdue todos and those due in the next 7 days, grouped by day (Overdue / Today / Tomorrow / weekday); like the dashboard lists, each row has a checkbox and priority / status menus, and `↑↓` / `Space` / `Enter` move, complete and open the note
- **Reminders** — Once / Hourly / Daily / Weekly / Monthly
- **Move to note** — The ⇄ icon in the todo header moves the todo (same status, dates, reminder) into another note
- **Quick add** — Optional always-on-top OTDO icon (all spaces, also over full-screen apps) and a global shortcut (default `⌘⌥T` / `Ctrl+Alt+T`, changeable in Settings → Quick add) open a small window that adds a todo or a note line to today's calendar note (todos understand dates like `tomorrow 15:00`, `friday`, `every monday 10am`, `yarın`, `her gün`), and a *Today* tab lists that note's todos with a search box so you can find, tick off or change their status (switch tabs with `⌘1`–`⌘4` or cycle with `⌘K`); a *Links* tab searches every link written in your notes (most opened first) and opens it with Enter — the same links show up in the command palette (`⌘⇧P`, `⌘↵` jumps to the note); right-click the icon for *Open OTDO*, *Hide floating icon* and *Quit OTDO*
- **Desktop notification** + optional **Telegram** message
- **macOS reminder sounds** — System default, silent, or built-in system sounds (Ping, Glass, …) with Preview

### Reminders (three scopes)
| Type | Source |
|------|--------|
| Todo reminder | Todo detail panel |
| Note reminder | NoteTagsBar → Reminder (list of open tasks) |
| Quick reminder | Command palette (`remind …`) |

Active schedules and history live on the **Notifications** page. Scheduling uses wall-clock time in the Electron main process (re-armed after sleep / App Nap / window focus) while the app is open.

### Dashboard & gamification
- Overview stats, deadlines, note/Drive/calendar counts
- Todos / Due today / Overdue / With deadline / High priority cards open a temporary todo list; status changes there update the todo in its note
- **Merge todos** — collects todos of day notes, all notes or selected notes into one note (“All day todos” / “All todos” / “Merged todos”); todos stay linked, export it from the editor
- XP, level, titles (Novice → Legend), streak, recent XP
- **XP toasts** + level-up toasts on earn
- Activity report (Daily / Monthly / Yearly) + CSV / Markdown export; Yearly also offers *Full year (notes + todos)* as one Markdown file

### Integrations
- **Google Drive** — Your own OAuth credentials; auto-sync; **Import from Drive folder** (`.md` + `.canvas.json`)
- **Telegram Bot** — Todo / note / quick reminder messages; `/list`, `/today`, `/search`, `/help`
- **Slack** — Messages you save for Later (Slack to-dos) become todos in today's note, once. Your own app's User OAuth Token (`todos:read`, `todos.list`); checked every minute while OTDO is open; only items saved after connecting; one-way (nothing changes in Slack)

### Backup & restore
- **Settings → Backup** exports the whole app state (notes metadata incl. icons / colors / tags / pins, todos, settings, gamification, Drive / Telegram / Slack credentials) to one JSON file
- Restore keeps your current Notes Folder Path and rebases note file paths onto it
- Note **files are not included** — copy your notes folder separately, set it as the Notes Folder Path, then restore

### Diagnostics
- Uncaught errors (main + renderer) and `console.error` output are appended to `errors.txt` in the userData folder (rotated at 1 MB) for later troubleshooting; quick-add requests are logged there too (type and duration only, never the typed text)
- The bug icon at the bottom right opens this log in the app (Refresh, Copy, Show file, Clear)

### UI
- **Color themes** — six dark tones (Midnight, Graphite, Ocean, Forest, Plum, Ember) in Settings → Appearance; applied to every window at once, including the floating icon and quick-add panel (no light theme)
- Configurable editor (line numbers, spell check, font, padding, max width, alignment)
- Sidebar hide/show; Help overlay
- macOS title bar; dock badge for unread notifications

## Requirements

- Node.js 18+
- npm

## Setup & run

```bash
npm install          # Install dependencies
npm run dev          # Vite + Electron (development)
npm run build        # Production build (dist + electron-builder)
npm run electron     # Electron against built dist
npm run icons:mac    # Generate macOS icon

npm test             # Self-checks + UI tests; run it locally, CI skips the UI tests
npm run test:unit    # Self-checks only (scripts/check-*.mjs); CI runs these + vite build on PRs
npm run test:ui      # vite build + Playwright UI tests against the real Electron app
npx playwright test editor-blocks -g fold   # One file / one test (after a vite build)
```

`npm run dev` → Vite at `http://localhost:5173`, Electron window opens automatically.

### UI tests

`tests/e2e/*.spec.js` drive the built app with Playwright's Electron support. Each test starts OTDO with a fresh temp profile and notes folder (`tests/e2e/fixtures.js`), so your real notes and settings are never touched, and checks both the UI and what lands on disk (`.md` files, `config.json`). Failures leave screenshots and an HTML report in `test-results/`.

When you add a feature, add a test next to the related ones: seed data with `test.use({ seed: { notes, todos, settings } })`, then use `win` (main window) and `otdo` (`read`, `files`, `todos`, `config`, `window(hash)`, `mainWindow(method)`).

## Releases (GitHub Actions)

Pushing a tag `v*` runs `.github/workflows/release.yml`, which builds on macOS (dmg + zip, arm64 and x64) and Windows (NSIS `.exe`, x64) and attaches the files to a GitHub Release.

```bash
# 1. bump "version" in package.json and merge it (the workflow fails if the tag and version differ)
git tag v1.0.14 && git push origin v1.0.14
```

macOS builds are **ad-hoc signed** (`scripts/adhoc-sign.js`) but not notarized, so on first launch macOS may say Apple cannot verify the app. Open **System Settings → Privacy & Security → Open Anyway**, or run `xattr -cr /Applications/OTDO.app`. Pick the `arm64` build on Apple Silicon and the `x64` build on Intel Macs. Removing the warning entirely needs an Apple Developer ID certificate and notarization.

## Mac release build

### 1. Version & metadata

Update the top-level fields in `package.json`:

```json
{
  "name": "otdo",
  "version": "1.0.14",
  "description": "OTDO - Simple Todo & Note App",
  "author": "Your Name <email@example.com>"
}
```

| Field | Purpose |
|-------|---------|
| `version` | Appears in output names (`OTDO-1.0.14-arm64.dmg`) |
| `author` | Clears electron-builder author warnings; package metadata |

### 2. Icon (optional)

If you changed `build/icon.svg` (the source of all app icons; `AppLogo.jsx` draws the same mark in the app):

```bash
npm run icons:mac
```

Produces `build/icon.png`, `build/icon-win.png`, `build/icon.icns` and `public/icon.png`.

### 3. Build commands

```bash
# Signed build (requires Developer ID certificate)
npm run build:mac

# Unsigned build — local testing / internal distribution
npm run build:mac:unsigned
```

### 4. Outputs

After a successful build, under `dist-electron/`:

| File | Description |
|------|-------------|
| `OTDO-{version}-arm64.dmg` | Installer disk image |
| `OTDO-{version}-arm64-mac.zip` | Zip package |
| `mac-arm64/OTDO.app` | Runnable app bundle |

### 5. Post-build smoke test

1. Open the `.dmg` (or run `OTDO.app` directly) and install if needed
2. Create a note / canvas, set a reminder; try Drive/Telegram if configured
3. Gatekeeper (not notarized): right-click → **Open**, or **Open Anyway** in Privacy & Security

### 6. Public distribution (later)

Apple **Developer ID** signing + **notarization** are required. For personal testing, `build:mac:unsigned` is enough.

```bash
security find-identity -v -p codesigning
export CSC_NAME="Developer ID Application: Your Name (TEAM_ID)"
npm run build:mac
```

## Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `EditorPage` | Block / canvas editor, tabs, split, search, export |
| `/dashboard` | `DashboardPage` | Stats, XP, activity report (daily / monthly / yearly + full-year export), merge todos |
| `/todos/:filter` | `TodoListPage` | Temporary todo list from a dashboard card (`open`, `dueToday`, `overdue`, `withDueDate`, `highPriority`); `upcoming` (sidebar *Upcoming*) groups overdue + next 7 days by day |
| `/notifications` | `NotificationsPage` | Active reminders + history |
| `/graph` | `GraphPage` | `@mention` note graph |
| `/help` | `HelpPage` | XP, shortcuts, remind examples |
| `/settings` | `SettingsPage` | Appearance, editor, notifications, tasks, quick add, storage, Drive, Telegram, Slack |
| `#/quick` | `QuickAddWindow` | Separate always-on-top quick-add window (bubble / panel), not inside the app layout |

## Architecture

```
Renderer (React + Zustand)  ←→  Preload (contextBridge)  ←→  Main (Electron)
     src/                           electron/preload.js         electron/main.js
```

| Layer | Responsibility |
|-------|----------------|
| **Main** | File I/O (text + base64), `electron-store`, notifications, reminder timers, Google OAuth callback, Slack requests (CORS), dock badge |
| **Preload** | `window.api` — safe IPC bridge |
| **Renderer** | UI, state, Drive/Telegram/export services |

### Startup flow

1. `settingsStore.init()` — Settings, Drive session
2. `todoStore.init()` — Todos + reminders
3. `noteStore.init()` — Note/folder meta, drafts, note reminders, trash purge
4. `notificationStore.init()` / `quickReminderStore.init()` / `gamificationStore.init()`
5. Telegram polling (~5s) and Slack to-do sync (1 min) when configured

## Data storage

| Data | Location | Format |
|------|----------|--------|
| Markdown notes | `notesPath` | `.md` |
| Canvas notes | `notesPath` | `.canvas.json` |
| Trashed notes | `notesPath/.otdo-trash` | same + meta `deletedAt` |
| Note versions | `notesPath/.otdo-history/<noteId>` | `<epoch-ms>.md` |
| Pasted / dropped images | `notesPath/.otdo-assets` | `.png` `.jpg` `.gif` `.webp` |
| Note/folder meta + editor layout | `electron-store` → `notesMeta` | JSON |
| Todos | `electron-store` → `todos` | JSON |
| Settings | `electron-store` → `settings` | JSON |
| Notification history | `electron-store` → `notifications` | JSON |
| Quick reminders | `electron-store` → `quickReminders` | JSON |
| Gamification (XP) | `electron-store` → `gamification` | JSON |

macOS userData: `~/Library/Application Support/OTDO` (also holds `errors.txt`)

Todo blocks in markdown link to todo records via `<!--todo:uuid-->` comments.

## IPC API (`window.api`)

```js
window.api.store.get/set/delete/getAll
window.api.fs.readFile/writeFile/listDir/mkdir/deleteFile/rmdir/exists/rename
// readFile / writeFile(path, …, { encoding: 'base64' }) — binary files (images, export)
window.api.dialog.openDirectory/openFile/saveFile
window.api.log.error(msg) / reveal()
window.api.notify(title, body)
window.api.reminder.schedule(id, config) / cancel(id) / list() / previewSound(sound)
window.api.onNotificationPush(cb) / onReminderExpired(cb)
window.api.oauth.googleDriveConnect(creds) / googleDriveCancel()
window.api.dock.setBadge(count)
window.api.shell.openExternal(url)
window.api.quickAdd.configure({ bubble, shortcut }) / ready() / onRequest(cb)  // main window
window.api.quickAdd.onMode(cb) / open() / close() / submit(payload) / today() / setStatus(id, status) // quick-add window
window.api.platform / isElectron
```

## State (Zustand)

| Store | File | Contents |
|-------|------|----------|
| `noteStore` | `src/store/noteStore.js` | Notes (`type`: markdown\|canvas), folders, tabs, drafts, note reminders, trash |
| `todoStore` | `src/store/todoStore.js` | Todo CRUD, reminders, repeating todos |
| `settingsStore` | `src/store/settingsStore.js` | Theme, editor, sounds, trash retention, integrations |
| `notificationStore` | `src/store/notificationStore.js` | Notification history, active reminder list |
| `quickReminderStore` | `src/store/quickReminderStore.js` | Standalone quick reminders |
| `gamificationStore` | `src/store/gamificationStore.js` | XP, level, streak, titles, toasts |
| `editorSearchStore` | `src/store/editorSearchStore.js` | Find options (match case, whole word, regex) |

## Project layout

```
otdo/
├── electron/
│   ├── main.js              # IPC, reminders, OAuth, dock badge
│   ├── preload.js
│   ├── googleOAuth.js
│   ├── reminderSchedule.js
│   ├── reminderMessages.js
│   ├── reminderNotify.js
│   └── telegramSend.js
├── scripts/                 # fix-electron-name, adhoc-sign, icons, check-*.mjs self-checks
├── tests/e2e/               # Playwright UI tests (fixtures.js + *.spec.js)
├── .github/workflows/       # release.yml (mac + windows installers), test.yml (self-checks + vite build on PRs)
├── docs/screenshots/        # README images
├── docs/gifs/               # README feature GIFs
├── src/
│   ├── App.jsx              # HashRouter, store init, Telegram polling
│   ├── components/
│   │   ├── editor/          # BlockEditor, tabs, split, SlashMenu, tags
│   │   ├── canvas/          # CanvasEditor, CanvasExportModal
│   │   ├── dashboard/       # DashboardPage, XP, activity report
│   │   ├── notifications/   # NotificationsPage
│   │   ├── help/            # HelpPage
│   │   ├── graph/           # GraphPage, NoteGraphCanvas
│   │   ├── layout/          # Sidebar (incl. Trash), CommandPalette, calendar
│   │   ├── settings/        # SettingsPage, setup guides
│   │   ├── notes/           # NewNoteModal, ExportModal
│   │   ├── todos/           # TodoBlock UI, ReminderForm, TodoListPage
│   │   ├── quick/           # QuickAddWindow (floating icon + quick-add panel)
│   │   └── common/          # Modal, ColorTag, XpToastStack, …
│   ├── store/
│   ├── services/            # exporter, googleDrive, telegram, slack
│   └── lib/                 # blocks, noteCanvas, noteTrash, gamification,
│                            # remindCommandParser, noteGraph, reminderSounds,
│                            # notesFolderScan, appBackup, todoNaturalDate,
│                            # editorSearch, noteImages, quickAdd, noteHistory,
│                            # blockOps, recentNotes, noteLinks, themes, …
├── USER_GUIDE.md
├── CLAUDE.md                # Agent / developer notes
└── package.json
```

## Tech stack

| Layer | Technology |
|-------|------------|
| UI | React 18, React Router 6 |
| Desktop | Electron 33 |
| Styling | Tailwind CSS 3 |
| State | Zustand 5 |
| Build | Vite 6, electron-builder |
| Export | html2canvas, jsPDF; canvas → SVG → PNG/JPG |
| Storage | electron-store + filesystem |
| Icons | lucide-react |

## License

[MIT](LICENSE) © 2026 Oktay Kocer
