import { Check, FolderOpen, CalendarPlus, Zap } from 'lucide-react'
import AppLogo from '../common/AppLogo'
import useSettingsStore from '../../store/settingsStore'
import useNoteStore from '../../store/noteStore'
import { activeNotes } from '../../lib/noteTrash'
import { formatAccelerator } from '../settings/QuickAddSettings'

const isElectron = typeof window !== 'undefined' && window.api?.isElectron

function Step({ n, done, Icon, title, text, action }) {
  return (
    <li className="flex items-start gap-3 p-3 rounded-xl border border-border bg-surface/60">
      <span className={`w-6 h-6 flex-none rounded-full flex items-center justify-center text-label font-semibold ${
        done ? 'bg-tag-info/20 text-tag-info' : 'bg-accent/20 text-accent'
      }`}>
        {done ? <Check size={13} /> : n}
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-body-sm font-medium ${done ? 'text-text-muted line-through' : 'text-text'}`}>{title}</p>
        <p className="text-label text-text-faint">{text}</p>
      </div>
      {action && !done && (
        <button
          type="button"
          onClick={action.onClick}
          className="flex-none flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-label font-medium hover:bg-accent/90"
        >
          <Icon size={13} />
          {action.label}
        </button>
      )}
    </li>
  )
}

// First-run guide shown in an empty tab until a notes folder is set and a note exists.
export function needsWelcome(notesPath, notes) {
  return (isElectron && !notesPath?.trim()) || activeNotes(notes).length === 0
}

export default function WelcomeCard() {
  const notesPath = useSettingsStore(s => s.notesPath)
  const shortcut = useSettingsStore(s => s.quickAddShortcut)
  const notes = useNoteStore(s => s.notes)
  const hasFolder = !isElectron || !!notesPath?.trim()
  const hasNote = activeNotes(notes).length > 0

  const chooseFolder = async () => {
    const path = await useSettingsStore.getState().browseNotesPath()
    if (path) await useNoteStore.getState().syncNotePaths()
  }

  return (
    <div className="max-w-md w-full space-y-5">
      <div className="text-center space-y-2">
        <AppLogo size={44} className="mx-auto" />
        <h2 className="text-headline-sm text-text">Welcome to OTDO</h2>
        <p className="text-body-sm text-text-muted">Notes and todos in plain Markdown files. Three steps to get going:</p>
      </div>
      <ol className="space-y-2">
        {isElectron && (
          <Step
            n={1}
            done={hasFolder}
            Icon={FolderOpen}
            title="Choose a notes folder"
            text={hasFolder ? notesPath : 'Your notes are saved there as .md files (existing ones are imported).'}
            action={{ label: 'Choose folder', onClick: chooseFolder }}
          />
        )}
        <Step
          n={isElectron ? 2 : 1}
          done={hasNote}
          Icon={CalendarPlus}
          title="Write your first note"
          text="Today's day note is a good start; type /todo for a task."
          action={{ label: "Open today's note", onClick: () => useNoteStore.getState().openOrCreateCalendarNote(new Date()) }}
        />
        {isElectron && (
          <Step
            n={3}
            done={false}
            Icon={Zap}
            title="Add todos from anywhere"
            text={`Press ${formatAccelerator(shortcut)} in any app to add a todo to today's note (Settings → Quick add).`}
          />
        )}
      </ol>
    </div>
  )
}
