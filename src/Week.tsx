import {
  ChartPie, Check, Clock3, Copy, Ellipsis, Pencil, Plus, SlidersHorizontal, Trash2,
} from 'lucide-react'
import { Coffee, StudyCat } from './Artwork'
import { Dropdown, SeverityIcon, StatusIcon, StatusPicker } from './Controls'
import {
  compareDue, localDate, severities, shiftDay, statuses, timeLabel,
  type Assignment, type Severity, type Status,
} from './assignments'

export type Filter = (Status | Severity)[]

export function Filters({ filters, change }: { filters: Filter, change: (values: Filter) => void }) {
  const toggle = (value: Filter[number]) => change(filters.includes(value)
    ? filters.filter(v => v !== value) : [...filters, value])
  return (
    <Dropdown label="Filter assignments" className={'btn filter-btn' + (filters.length ? ' active' : '')}
      trigger={<><SlidersHorizontal /><span>Filter</span>{filters.length > 0 && <b>{filters.length}</b>}</>}>
      {() => (
        <div className="filters">
          <div className="popup-title">Status<button onClick={() => change([])} disabled={!filters.length}>Reset</button></div>
          {statuses.map(status => (
            <button key={status} aria-pressed={filters.includes(status)} onClick={() => toggle(status)}>
              <StatusIcon status={status} />{status}{filters.includes(status) && <Check className="tick" />}
            </button>
          ))}
          <hr />
          <div className="popup-title">Severity</div>
          {severities.map(severity => (
            <button key={severity} aria-pressed={filters.includes(severity)} onClick={() => toggle(severity)}>
              <span className={severity}><SeverityIcon severity={severity} /></span>
              {severity}{filters.includes(severity) && <Check className="tick" />}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  )
}

interface TaskActions {
  edit: (item: Assignment) => void
  remove: (item: Assignment) => void
  save: (item: Assignment) => void
}

function Task({ item, actions }: { item: Assignment, actions: TaskActions }) {
  return (
    <article className={'task ' + item.severity} data-status={item.status} data-complete={item.status === 'Complete'}>
      <div className="severity"><SeverityIcon severity={item.severity} />{item.severity}</div>
      <Dropdown label={'Options for ' + item.title} className="more icon-btn" trigger={<Ellipsis />}>
        {close => <>
          <button onClick={() => { close(); actions.edit(item) }}><Pencil /> Edit</button>
          <button onClick={() => {
            close()
            actions.edit({ ...item, id: '', title: item.title + ' (copy)', status: 'To do' })
          }}><Copy /> Duplicate</button>
          <button className="delete" onClick={() => { close(); actions.remove(item) }}><Trash2 /> Delete</button>
        </>}
      </Dropdown>
      <button className="task-title" title={item.title} onClick={() => actions.edit(item)}>
        <span>{item.title}</span>
      </button>
      <div className="due-time"><Clock3 />{timeLabel(item.dueTime)}</div>
      <StatusPicker item={item} onChange={status => actions.save({ ...item, status })} />
    </article>
  )
}

function Progress({ items }: { items: Assignment[] }) {
  const complete = items.filter(item => item.status === 'Complete').length
  const percent = items.length ? Math.round(100 * complete / items.length) : 0
  return (
    <section className="progress-panel">
      <h2><ChartPie />Weekly progress</h2>
      <div className="progress-stats"><strong>{percent}%</strong><span>{complete} of {items.length} complete</span></div>
      <div className="track"><div style={{ width: percent + '%' }} /></div>
      <StudyCat />
    </section>
  )
}

interface WeekProps {
  first: string
  today: string
  items: Assignment[]
  layout: 'grid' | 'list'
  filters: Filter
  actions: TaskActions
  add: (date: string) => void
}

export function Week({ first, today, items, layout, filters, actions, add }: WeekProps) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(first, i))
  const week = items.filter(item => days.includes(item.dueDate)).sort(compareDue)
  const showAllStatus = !statuses.some(s => filters.includes(s))
  const showAllSeverity = !severities.some(s => filters.includes(s))
  const visible = week.filter(item => (showAllStatus || filters.includes(item.status))
    && (showAllSeverity || filters.includes(item.severity)))
  const sparse = new Set(visible.map(item => item.dueDate)).size < 5

  return (
    <div className={'week ' + layout}>
      {days.map(date => {
        const day = localDate(date)
        const name = day.toLocaleString('en-US', { weekday: 'long' })
        const tasks = visible.filter(item => item.dueDate === date)
        return (
          <section className={'day' + (date === today ? ' today' : '')} key={date} data-busy={tasks.length >= 3}
            aria-label={name + ' ' + day.getDate()} aria-current={date === today ? 'date' : undefined}>
            <div className="day-heading">
              <h2><time dateTime={date}>{day.getDate()}</time>{name}</h2>
              <button className="icon-btn" aria-label={'Add assignment for ' + name}
                title={'Add assignment for ' + name} onClick={() => add(date)}><Plus /></button>
            </div>
            {tasks.map(item => <Task item={item} actions={actions} key={item.id} />)}
            {!tasks.length && <button className="empty" aria-label={'Create assignment on ' + name} onClick={() => add(date)}>
              {filters.length ? 'No matches' : sparse && date !== today
                ? <span><Plus />Add assignment</span> : <><Coffee />No assignments</>}
            </button>}
          </section>
        )
      })}
      <Progress items={week} />
    </div>
  )
}
