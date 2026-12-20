import Papa from 'papaparse'
import { gradeSummary, validPercentage, type Grade } from './grades.ts'

export const statuses = ['To do', 'In progress', 'Complete'] as const
export const severities = ['Weekly', 'Assignment', 'Assessment'] as const
export type Status = typeof statuses[number]
export type Severity = typeof severities[number]

export const courseIcons = [
  'Book', 'Calculator', 'Code', 'Flask', 'Atom', 'Globe', 'Pen', 'Palette',
  'Music', 'Languages', 'History', 'Business', 'Brain', 'Biology', 'Sports', 'Graduation',
] as const
export type CourseIcon = typeof courseIcons[number]

export interface Course {
  id: string
  name: string
  hidden: boolean
  color?: string
  icon?: CourseIcon
  grades?: Grade[]
}

export interface Assignment {
  classId?: string
  id: string
  title: string
  dueDate: string
  dueTime: string
  severity: Severity
  status: Status
  notes: string
}

// Calendar days stay local, including across daylight saving changes.
export function dateKey(day = new Date()) {
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0')].join('-')
}

export function localDate(key: string) {
  return new Date(key + 'T12:00:00')
}

export function shiftDay(key: string, offset: number) {
  const day = localDate(key)
  day.setDate(day.getDate() + offset)
  return dateKey(day)
}

export function monday(key: string) {
  return shiftDay(key, -((localDate(key).getDay() + 6) % 7))
}

export function weekTitle(first: string, short = false) {
  const start = localDate(first)
  const end = localDate(shiftDay(first, 6))
  const month = (d: Date) => d.toLocaleString('en-US', { month: short ? 'short' : 'long' })
  const from = month(start) + ' ' + start.getDate()
  const to = (start.getMonth() === end.getMonth() ? '' : month(end) + ' ') + end.getDate()
  const year = start.getFullYear() !== end.getFullYear() ? ', ' + start.getFullYear() : ''
  return from + year + ' – ' + to + ', ' + end.getFullYear()
}

export function timeLabel(time: string) {
  if (!time) return 'All day'
  const [hour, minute] = time.split(':')
  return (Number(hour) % 12 || 12) + ':' + minute + (Number(hour) < 12 ? ' AM' : ' PM')
}

export function compareDue(a: Assignment, b: Assignment) {
  return a.dueDate.localeCompare(b.dueDate) || (a.dueTime || '24:00').localeCompare(b.dueTime || '24:00')
}

const severityRank: Record<Severity, number> = { Assessment: 0, Assignment: 1, Weekly: 2 }

export function comparePriorityThenDue(a: Assignment, b: Assignment) {
  return (severityRank[a.severity] - severityRank[b.severity]) || compareDue(a, b)
}

export function examples(today: string): Assignment[] {
  const start = monday(today)
  const sample = (day: number, title: string, dueTime: string, severity: Severity, status: Status, notes: string) =>
    ({ title, dueDate: shiftDay(start, day), dueTime, severity, status, notes })
  return [
    sample(0, 'Design wireframes', '14:00', 'Assignment', 'Complete', 'Export the three mobile screens as a PDF.'),
    sample(0, 'Chapter 4 reading', '23:59', 'Weekly', 'Complete', 'Take notes on the case study.'),
    sample(1, 'Statistics quiz', '10:00', 'Assessment', 'Complete', 'Review probability distributions.'),
    sample(2, 'Discussion post', '12:00', 'Weekly', 'Complete', 'Reply to two classmates.'),
    sample(2, 'Physics lab report', '23:59', 'Assignment', 'In progress', 'Include the error analysis and graphs.'),
    sample(3, 'Research proposal', '17:00', 'Assignment', 'In progress', 'Choose three sources for the bibliography.'),
    sample(4, 'Calculus midterm', '09:30', 'Assessment', 'In progress', 'Practice chapters 1–5. Bring a calculator.'),
    sample(4, 'Weekly reflection', '23:59', 'Weekly', 'To do', 'Write 250 words about the group project.'),
    sample(6, 'Problem set 6', '18:00', 'Weekly', 'To do', 'Exercises 1, 3, 6 and 12.'),
    sample(6, 'Portfolio update', '23:59', 'Assignment', 'To do', 'Upload the final project screenshots.'),
  ].map((item, i) => ({ ...item, id: 'example-' + i }))
}

export const isExample = (item: Assignment) => item.id.startsWith('example-')

const assignmentOnly = ['dueDate', 'dueTime', 'severity', 'status', 'notes']
const fields = ['id', 'title', ...assignmentOnly, 'classId', 'className', 'classHidden', 'classColor', 'classIcon',
  'gradeScore', 'gradeWeight']

// Escape spreadsheet formula prefixes and preserve literal leading apostrophes on round trip.
const cell = (value: string) => /^(?:'|\s*[=+@-]|[\t\r\n])/.test(value) ? "'" + value : value
const uncell = (value: string) => value.startsWith("'") && cell(value.slice(1)) === value ? value.slice(1) : value

export function toCsv(items: Assignment[], courses: Course[] = []) {
  // Separate class rows preserve even classes with no assignments.
  return Papa.unparse({ fields, data: [
    ...items.map(item => ({ ...item, title: cell(item.title), notes: cell(item.notes) })),
    ...courses.map(course => ({
      classId: course.id, className: cell(course.name), classHidden: String(course.hidden),
      classColor: course.color, classIcon: course.icon,
    })),
    ...courses.flatMap(course => (course.grades ?? []).map(grade => ({
      id: grade.id, title: cell(grade.title), classId: course.id,
      gradeScore: grade.score, gradeWeight: grade.weight,
    }))),
  ] })
}

export function fromCsv(csv: string): Assignment[] {
  return parseBoard(csv).items
}

export function parseBoard(csv: string) {
  const { data, errors } = Papa.parse<string[]>(csv, { delimiter: ',', skipEmptyLines: 'greedy' })
  const columns = data.shift() ?? []
  if (errors.length || new Set(columns).size !== columns.length ||
      !['title', 'dueDate', 'severity', 'status'].every(key => columns.includes(key))) {
    throw new Error('Use a CSV with title, dueDate, severity and status columns. Download a copy for the format.')
  }
  const seen = new Set<string>()
  const courses: Course[] = []
  const grades = new Map<string, Grade[]>()
  const items: Assignment[] = []
  const validId = /^[a-z0-9_][\w-]*$/i
  data.forEach((values, i) => {
    const read = (key: string) => values[columns.indexOf(key)] ?? ''
    const classId = read('classId')
    const color = read('classColor')
    const icon = courseIcons.find(value => value === read('classIcon'))
    const isGrade = Boolean(read('gradeScore') || read('gradeWeight'))
    if (read('className') || read('classHidden') || color || read('classIcon')) {
      const name = uncell(read('className')).trim()
      const hidden = read('classHidden').toLowerCase()
      if (isGrade || values.length !== columns.length || !validId.test(classId) || !name ||
          !['', 'true', 'false'].includes(hidden) || read('id') || read('title') || assignmentOnly.some(read) ||
          (color && !/^#[0-9a-f]{6}$/i.test(color)) || (read('classIcon') && !icon) ||
          courses.some(c => c.id === classId || c.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`Invalid or duplicate class on CSV row ${i + 2}.`)
      }
      courses.push({ id: classId, name, hidden: hidden === 'true', ...(color && { color }), ...(icon && { icon }) })
      return
    }
    const id = read('id') || crypto.randomUUID()
    const title = uncell(read('title')).trim()
    if (isGrade) {
      const score = Number(read('gradeScore'))
      const weight = Number(read('gradeWeight'))
      if (values.length !== columns.length || !validId.test(id) || seen.has(id) || !title ||
          !validId.test(classId) || assignmentOnly.some(read) || !read('gradeScore').trim() ||
          !validPercentage(score) || !validPercentage(weight) || weight === 0) {
        throw new Error(`Invalid grade on CSV row ${i + 2}. Check the class, score and weight.`)
      }
      seen.add(id)
      const entries = grades.get(classId) ?? []
      entries.push({ id, title, score, weight })
      grades.set(classId, entries)
      return
    }
    const dueDate = read('dueDate')
    const dueTime = read('dueTime')
    const severity = severities.find(value => value === read('severity'))
    const status = statuses.find(value => value === read('status'))
    if (values.length !== columns.length || !validId.test(id) || seen.has(id) ||
        !title || dateKey(localDate(dueDate)) !== dueDate ||
        (dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime)) || !severity || !status) {
      throw new Error(`Invalid CSV row ${i + 2}. Check the ID, title, date (YYYY-MM-DD), time (HH:MM), severity and status.`)
    }
    seen.add(id)
    items.push({ id, title, dueDate, dueTime, status, severity, notes: uncell(read('notes')),
      ...(classId && { classId }) })
  })
  const byId = new Map(courses.map(c => [c.id, c]))
  if (items.some(item => item.classId && !byId.has(item.classId))) {
    throw new Error('An assignment references a missing class. Include all class rows in your CSV.')
  }
  for (const [classId, entries] of grades) {
    const course = byId.get(classId)
    if (!course) throw new Error('A grade references a missing class. Include all class rows in your CSV.')
    if (gradeSummary(entries).weight > 100) throw new Error(`Grade weights exceed 100% for ${course.name}.`)
    course.grades = entries
  }
  return { items, courses }
}
