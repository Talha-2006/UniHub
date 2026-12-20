import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronDown, ChevronLeft, ChevronRight, Download, Eraser, FileSpreadsheet, HardDrive,
  GraduationCap, LayoutGrid, List, Moon, Plus, Sun, Unplug, Upload, X,
} from 'lucide-react'
import { Logo } from './Artwork'
import { Classes, Dialog, Dropdown, Editor } from './Controls'
import { GradeTracker } from './GradeTracker'
import { Filters, Week, type Filter } from './Week'
import { dateKey, parseBoard, isExample, monday, shiftDay, weekTitle, type Assignment } from './assignments'
import { chooseCopy, downloadCsv, filename, openBoard, type Board } from './storage'
import '@fontsource-variable/dm-sans'
import './style.css'

type Confirmation = { title: string, message: string, action: string, accept: () => void }

const storageLocation = 'isTauri' in window && window.isTauri === true ? 'app storage' : 'browser storage'

function App({ board }: { board: Board }) {
  const [today, setToday] = useState(dateKey())
  const [selectedWeek, setWeek] = useState<string | null>(null)
  const first = selectedWeek ?? monday(today)
  const [items, setItems] = useState(board.items)
  const [courses, setCourses] = useState(board.courses)
  const [managing, setManaging] = useState(false)
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [filters, setFilters] = useState<Filter>([])
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('unihub.theme') === 'dark' } catch { return false }
  })
  const [draft, setDraft] = useState<Assignment | null>(null)
  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const [copy, setCopy] = useState<FileSystemFileHandle>()
  const [message, setMessage] = useState('')
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'failed'>('saved')
  const importInput = useRef<HTMLInputElement>(null)
  const revision = useRef(0)

  useEffect(() => {
    const timer = window.setInterval(() => setToday(dateKey()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 5000)
    return () => window.clearTimeout(timer)
  }, [message])
  useEffect(() => {
    if (saveState === 'saved') return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveState])

  function selectWeek(start: string) {
    setWeek(start === monday(today) ? null : start)
  }

  function change(next: Assignment[], mirror: FileSystemFileHandle | null | undefined = copy, nextCourses = courses) {
    const version = ++revision.current
    setItems(next)
    setCourses(nextCourses)
    setSaveState('saving')
    board.save(next, nextCourses, mirror ?? undefined).then(() => {
      if (version === revision.current) setSaveState('saved')
    }).catch(() => {
      if (version === revision.current) setSaveState('failed')
    })
  }

  function add(date: string) {
    setDraft({ id: '', title: '', dueDate: date, dueTime: '23:59', notes: '', status: 'To do', severity: 'Assignment' })
  }

  function save(item: Assignment) {
    const updated = !item.id || isExample(item) ? { ...item, id: crypto.randomUUID() } : item
    change(item.id ? items.map(other => other.id === item.id ? updated : other) : [...items, updated])
    if (draft) {
      selectWeek(monday(item.dueDate))
      setDraft(null)
      setFilters([])
    }
  }

  function remove(item: Assignment) {
    setConfirm({
      title: 'Delete assignment?',
      message: `“${item.title}” and its notes will be removed from the CSV.`,
      action: 'Delete',
      accept: () => {
        change(items.filter(other => other.id !== item.id))
        setDraft(null)
      },
    })
  }

  async function importFile(file: File) {
    try {
      const { items: data, courses: imported } = parseBoard(await file.text())
      const gradeCount = imported.reduce((count, course) => count + (course.grades?.length ?? 0), 0)
      setConfirm({
        title: 'Replace your board?',
        message: `Importing ${file.name} will replace all weeks, classes and grades with ${data.length} assignment(s), ${imported.length} class(es) and ${gradeCount} grade(s). Download a copy first if you want to keep this board.`,
        action: 'Import CSV',
        accept: () => {
          change(data, copy, imported)
          setFilters([])
          const weeks = data.map(item => monday(item.dueDate)).sort()
          selectWeek(weeks.find(week => week >= monday(today)) ?? weeks.at(-1) ?? monday(today))
          setMessage('CSV imported')
        },
      })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not read the CSV.')
    }
  }

  async function saveCopy() {
    try {
      const handle = await chooseCopy()
      setCopy(handle)
      change(items, handle)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setMessage('Could not connect a file. Use Download CSV to save a copy.')
      }
    }
  }

  const storageText = board.persistent ? `CSV file in ${storageLocation}` : 'Session only'
  const warning = saveState === 'failed' ? 'Save failed. Download a CSV to keep your changes.'
    : !board.persistent && !copy ? 'Storage unavailable. Download a CSV before closing UniHub.' : ''

  return (
    <div className="app" data-theme={dark ? 'dark' : 'light'}>
      <header>
        <div className="wrap topbar">
          <div className="brand"><Logo />UniHub</div>
          <div className="tools">
            <button className="classes-btn" aria-label="Classes" title="Classes" onClick={() => setManaging(true)}>
              <GraduationCap /><span>Classes</span>
            </button>
            <input ref={importInput} type="file" accept=".csv,text/csv" hidden aria-label="Import CSV file"
              onChange={e => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void importFile(file)
              }} />
            <Dropdown className="file-btn" label="CSV file options" trigger={<>
              <FileSpreadsheet /><span>{copy?.name ?? filename}</span><ChevronDown />
            </>}>
              {close => (
                <div className="file-options">
                  <div className="storage">
                    <strong>{saveState === 'failed' ? 'Save failed' : saveState === 'saving' ? 'Saving…' : storageText}</strong>
                    {copy ? `Also saving to ${copy.name} until you close UniHub.` : 'Download a copy to keep a backup.'}
                  </div>
                  <hr />
                  <button onClick={() => { close(); downloadCsv(items, courses) }}><Download />Download CSV</button>
                  {copy
                    ? <button onClick={() => { close(); setCopy(undefined); change(items, null) }}>
                      <Unplug />Disconnect disk copy
                    </button>
                    : <>
                      <button onClick={() => { close(); importInput.current?.click() }}><Upload />Import CSV</button>
                      {'showSaveFilePicker' in window && <button onClick={() => { close(); void saveCopy() }}>
                        <HardDrive />Auto-save to disk…
                      </button>}
                    </>}
                  {items.some(isExample) && <>
                    <hr />
                    <button onClick={() => {
                      close()
                      setConfirm({
                        title: 'Remove examples?', action: 'Remove examples',
                        message: 'Only the original examples will be removed. Assignments you added or edited will stay.',
                        accept: () => change(items.filter(item => !isExample(item))),
                      })
                    }}><Eraser />Remove examples</button>
                  </>}
                </div>
              )}
            </Dropdown>
            <button className="icon-btn theme-btn" aria-label={dark ? 'Use light mode' : 'Use dark mode'}
              onClick={() => {
                setDark(!dark)
                try { localStorage.setItem('unihub.theme', dark ? 'light' : 'dark') } catch { /* Session only. */ }
              }}>{dark ? <Sun /> : <Moon />}</button>
            <div className="divider" />
            <button className="btn primary create" aria-label="New assignment"
              onClick={() => add(first === monday(today) ? today : first)}><Plus />New<span> assignment</span></button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="toolbar">
          <h1 aria-live="polite">
            <span className="long-date">{weekTitle(first)}</span>
            <span className="short-date">{weekTitle(first, true)}</span>
          </h1>
          <div className="navigation">
            <button aria-label="Previous week" onClick={() => selectWeek(shiftDay(first, -7))}><ChevronLeft /></button>
            <button onClick={() => setWeek(null)}>Today</button>
            <button aria-label="Next week" onClick={() => selectWeek(shiftDay(first, 7))}><ChevronRight /></button>
          </div>
          <div className="view-controls">
            <Filters filters={filters} change={setFilters} />
            <div className="switch">
              <button aria-label="Grid view" title="Grid view" aria-pressed={layout === 'grid'}
                onClick={() => setLayout('grid')}><LayoutGrid /></button>
              <button aria-label="List view" title="List view" aria-pressed={layout === 'list'}
                onClick={() => setLayout('list')}><List /></button>
            </div>
          </div>
        </div>
        {warning && <div className="warning" role="alert">{warning}
          <button onClick={() => downloadCsv(items, courses)}>Download CSV</button>
        </div>}
        <Week first={first} today={today} items={items} courses={courses} layout={layout} filters={filters}
          actions={{ edit: setDraft, remove, save }} add={add} onSelectWeek={selectWeek} />
        <GradeTracker courses={courses} change={next => change(items, copy, next)} manage={() => setManaging(true)} />
      </main>
      {draft && <Editor initial={draft} courses={courses} manage={() => setManaging(true)}
        save={save} close={() => setDraft(null)} remove={() => remove(draft)} />}
      {managing && <Classes courses={courses} change={next => change(items, copy, next)} close={() => setManaging(false)} />}
      {confirm && <Dialog title={confirm.title} close={() => setConfirm(null)}>
        <p>{confirm.message}</p>
        <footer>
          <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
          <button className="btn primary" onClick={() => { confirm.accept(); setConfirm(null) }}>{confirm.action}</button>
        </footer>
      </Dialog>}
      {message && <div className="toast" role="status">{message}
        <button className="icon-btn" aria-label="Dismiss" onClick={() => setMessage('')}><X /></button>
      </div>}
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)
openBoard().then(board => root.render(<App board={board} />)).catch(() => {
  root.render(<main className="wrap"><h1>UniHub couldn’t open your CSV.</h1>
    <p>Check {storageLocation} permissions and available space, then reload. Your file hasn’t been replaced.</p>
    <button className="btn" onClick={() => location.reload()}>Retry</button>
  </main>)
})
