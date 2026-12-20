import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check, CircleCheck, CircleDashed, ClipboardCheck, FileText, Pencil, Repeat2, Trash2, X,
} from 'lucide-react'
import { severities, statuses, type Assignment, type Course, type Severity, type Status } from './assignments'
import { CourseBadge, courseStyle, StylePicker } from './CourseBadge'

export function Dropdown({ label, trigger, children, className = '', align = 'right', title }: {
  label: string
  trigger: ReactNode
  children: (close: () => void) => ReactNode
  className?: string
  align?: 'right' | 'left'
  title?: string
}) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)

  useLayoutEffect(() => {
    const panel = popup.current
    const button = anchor.current
    if (!open || !panel || !button) return
    function place() {
      const rect = button!.getBoundingClientRect()
      const { width, height } = panel!.getBoundingClientRect()
      const left = align === 'right' ? rect.right - width : rect.left
      const flip = rect.bottom + height + 10 > innerHeight && rect.top > height + 8
      panel!.style.left = Math.max(8, Math.min(left, innerWidth - width - 8)) + 'px'
      panel!.style.top = Math.max(8, flip ? rect.top - height - 6 : Math.min(rect.bottom + 6, innerHeight - height - 8)) + 'px'
    }
    const dismiss = (event: Event) => {
      if (!panel.contains(event.target as Node) && !button.contains(event.target as Node)) close()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close()
        button.focus()
      }
    }
    place()
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, align])

  return (
    <>
      <button type="button" className={className} ref={anchor} aria-label={label} title={title}
        aria-expanded={open} onClick={() => setOpen(!open)}>{trigger}</button>
      {open && <div ref={popup} className="popup" role="group" aria-label={label}>{children(close)}</div>}
    </>
  )
}

export function StatusIcon({ status }: { status: Status }) {
  if (status === 'Complete') return <CircleCheck className="done-icon" />
  if (status === 'In progress') return <span className="progress-icon" aria-hidden="true" />
  return <CircleDashed className="todo-icon" />
}

export function SeverityIcon({ severity }: { severity: Severity }) {
  const Icon = { Weekly: Repeat2, Assignment: FileText, Assessment: ClipboardCheck }[severity]
  return <Icon />
}

export function StatusPicker({ item, onChange }: { item: Assignment, onChange: (status: Status) => void }) {
  return (
    <Dropdown className="task-status" label={`Change status for ${item.title}, currently ${item.status}`}
      trigger={<><StatusIcon status={item.status} />{item.status}</>}>
      {close => statuses.map(status => (
        <button key={status} onClick={() => { close(); onChange(status) }}>
          <StatusIcon status={status} />{status}{status === item.status && <Check className="tick" />}
        </button>
      ))}
    </Dropdown>
  )
}

export function Dialog({ title, children, close }: { title: string, children: ReactNode, close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}
      onClick={e => { if (e.target === ref.current) close() }}>
      <div className="dialog-inner">
        <div className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={close}><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Classes({ courses, change, close }: {
  courses: Course[]
  change: (courses: Course[]) => void
  close: () => void
}) {
  const [editing, setEditing] = useState('')
  const [name, setName] = useState('')
  const [style, setStyle] = useState(courseStyle())
  const input = useRef<HTMLInputElement>(null)
  const duplicate = courses.some(c => c.id !== editing && c.name.toLowerCase() === name.trim().toLowerCase())
  function start(course?: Course) {
    setEditing(course?.id ?? '')
    setName(course?.name ?? '')
    setStyle(courseStyle(course))
    input.current?.focus()
  }
  return (
    <Dialog title="Classes" close={close}>
      <form className="class-form" onSubmit={event => {
        event.preventDefault()
        if (!name.trim() || duplicate) return
        change(editing
          ? courses.map(c => c.id === editing ? { ...c, ...style, name: name.trim() } : c)
          : [...courses, { id: crypto.randomUUID(), ...style, name: name.trim(), hidden: false }])
        start()
      }}>
        <label className="class-name">Class name
          <CourseBadge {...style} />
          <input ref={input} required value={name} placeholder="e.g. CSC 207" onChange={e => setName(e.target.value)} />
        </label>
        <StylePicker value={style} change={setStyle} />
        <div className="class-actions">
          {editing && <button type="button" className="btn" onClick={() => start()}>Cancel</button>}
          <button className="btn primary" disabled={!name.trim() || duplicate}>{editing ? 'Save changes' : 'Add class'}</button>
        </div>
      </form>
      {duplicate && <p role="alert">That class already exists.</p>}
      <p className="class-hint">Hiding a class keeps its grades and existing assignments. It disappears from the grade tracker and the picker for new assignments.</p>
      {courses.map(course => (
        <div className="class-row" key={course.id}>
          <CourseBadge {...courseStyle(course)} />
          <strong>{course.name}{course.hidden && <small>Hidden</small>}</strong>
          <button className="icon-btn" aria-label={'Edit ' + course.name} title="Edit class" onClick={() => start(course)}><Pencil /></button>
          <button className="btn" aria-label={(course.hidden ? 'Show ' : 'Hide ') + course.name}
            onClick={() => change(courses.map(c => c.id === course.id ? { ...c, hidden: !c.hidden } : c))}>
            {course.hidden ? 'Show' : 'Hide'}
          </button>
        </div>
      ))}
      <footer><button className="btn" onClick={close}>Done</button></footer>
    </Dialog>
  )
}

export function Editor({ initial, close, save, remove, courses, manage }: {
  courses: Course[]
  manage: () => void
  initial: Assignment
  close: () => void
  save: (item: Assignment) => void
  remove: () => void
}) {
  const editing = Boolean(initial.id)
  const [item, setItem] = useState(() => !editing && courses.some(c => c.id === initial.classId && c.hidden)
    ? { ...initial, classId: undefined } : initial)
  const selected = courses.find(c => c.id === item.classId)
  const classId = selected?.hidden && selected.id !== initial.classId ? undefined : item.classId
  return (
    <Dialog title={editing ? 'Edit assignment' : 'New assignment'} close={close}>
      <form onSubmit={e => {
        e.preventDefault()
        if (item.title.trim()) save({ ...item, classId, title: item.title.trim() })
      }}>
        <label>Title
          <input required placeholder="Assignment title" value={item.title}
            onChange={e => setItem({ ...item, title: e.target.value })} />
        </label>
        <div className="class-picker">
          <label htmlFor="class-picker">Class</label>
          <button type="button" onClick={manage}>Manage classes</button>
          <div className="class-select">
          {classId && <CourseBadge {...courseStyle(selected)} />}
          <select id="class-picker" value={classId ?? ''}
            onChange={e => setItem({ ...item, classId: e.target.value || undefined })}>
            <option value="">No class</option>
            {courses.filter(c => !c.hidden || (editing && initial.classId === c.id)).map(c =>
              <option key={c.id} value={c.id}><CourseBadge {...courseStyle(c)} />{c.name}{c.hidden ? ' (hidden)' : ''}</option>)}
          </select>
          </div>
        </div>
        <div className="date-inputs">
          <label>Due date
            <input type="date" required min="1000-01-01" max="9999-12-31" value={item.dueDate}
              onChange={e => setItem({ ...item, dueDate: e.target.value })} />
          </label>
          <label>Time <span>(optional)</span>
            <input type="time" value={item.dueTime} onChange={e => setItem({ ...item, dueTime: e.target.value })} />
          </label>
        </div>
        <fieldset>
          <legend>Severity</legend>
          <div className="choices">
            {severities.map(severity => (
              <button type="button" key={severity} aria-pressed={severity === item.severity}
                className={severity} onClick={() => setItem({ ...item, severity })}>
                <SeverityIcon severity={severity} />{severity}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Status</legend>
          <div className="choices">
            {statuses.map(status => (
              <button type="button" key={status} data-status={status} aria-pressed={status === item.status}
                onClick={() => setItem({ ...item, status })}>
                <StatusIcon status={status} />{status}
              </button>
            ))}
          </div>
        </fieldset>
        <label>Notes <span>(optional)</span>
          <textarea rows={3} placeholder="Add details, links or reminders…" value={item.notes}
            onChange={e => setItem({ ...item, notes: e.target.value })} />
        </label>
        <footer>
          {editing && <button type="button" aria-label="Delete assignment" className="icon-btn delete" onClick={remove}><Trash2 /></button>}
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button type="submit" className="btn primary" disabled={!item.title.trim()}>
            {editing ? 'Save changes' : 'Create assignment'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
