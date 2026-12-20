import { useState } from 'react'
import { GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Course } from './assignments'
import { Dialog } from './Controls'
import { CourseBadge, courseStyle } from './CourseBadge'
import { gradeSummary, validPercentage, type Grade } from './grades'

function GradeEditor({ course, initial, close, save }: {
  course: Course
  initial?: Grade
  close: () => void
  save: (grades: Grade[]) => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [score, setScore] = useState(String(initial?.score ?? ''))
  const [weight, setWeight] = useState(String(initial?.weight ?? ''))
  const [deleting, setDeleting] = useState(false)
  const grades = course.grades ?? []
  const others = grades.filter(g => g.id !== initial?.id)
  const available = gradeSummary(others).remaining
  const scoreValid = score !== '' && validPercentage(Number(score))
  const weightValid = validPercentage(Number(weight)) && Number(weight) > 0 && Number(weight) <= available
  const valid = title.trim() && scoreValid && weightValid

  if (deleting && initial) return (
    <Dialog key="delete" title="Delete grade?" close={() => setDeleting(false)}>
      <p>Remove “{initial.title}” from {course.name} and recalculate the current grade?</p>
      <footer>
        <button className="btn" onClick={() => setDeleting(false)}>Cancel</button>
        <button className="btn primary" onClick={() => save(others)}>Delete</button>
      </footer>
    </Dialog>
  )
  return (
    <Dialog title={initial ? 'Edit grade' : 'Add grade'} close={close}>
      <form onSubmit={event => {
        event.preventDefault()
        if (!valid) return
        const grade = { id: initial?.id ?? crypto.randomUUID(), title: title.trim(),
          score: Number(score), weight: Number(weight) }
        save(initial ? grades.map(g => g.id === initial.id ? grade : g) : [...grades, grade])
      }}>
        <div className="grade-course"><CourseBadge {...courseStyle(course)} />{course.name}</div>
        <label>Assessment name
          <input required value={title} placeholder="e.g. Midterm" onChange={e => setTitle(e.target.value)} />
        </label>
        <div className="grade-inputs">
          <label>Score (%)
            <input type="number" inputMode="decimal" required min="0" max="100" step="0.01"
              placeholder="85" value={score} onChange={e => setScore(e.target.value)} />
          </label>
          <label>Weight (%)
            <input type="number" inputMode="decimal" required min="0.01" max={available} step="0.01"
              placeholder="20" value={weight} onChange={e => setWeight(e.target.value)} />
          </label>
        </div>
        <p className="grade-hint" aria-live="polite">
          {score && !scoreValid ? 'Enter a score from 0 to 100 with up to two decimal places.'
            : weight && !weightValid
              ? `Enter a weight from 0.01% to ${available}% with up to two decimal places.`
              : `Available weight for this grade is ${available}%.`}
        </p>
        <footer>
          {initial && <button type="button" className="icon-btn delete" aria-label="Delete grade"
            onClick={() => setDeleting(true)}><Trash2 /></button>}
          <button type="button" className="btn" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={!valid}>{initial ? 'Save changes' : 'Save grade'}</button>
        </footer>
      </form>
    </Dialog>
  )
}

function GradeCard({ course, change }: { course: Course, change: (grades: Grade[]) => void }) {
  const [draft, setDraft] = useState<{ initial?: Grade } | null>(null)
  const grades = course.grades ?? []
  const { weight, current } = gradeSummary(grades)
  const style = courseStyle(course)
  return (
    <article className="grade-card" aria-label={course.name}>
      <div className="grade-head">
        <h3 className="grade-course"><CourseBadge {...style} />{course.name}</h3>
        <button className="add-grade" aria-label={'Add grade for ' + course.name}
          disabled={weight === 100} title={weight === 100 ? 'All course weight is assigned' : undefined}
          onClick={() => setDraft({})}><Plus />Add grade</button>
      </div>
      <div className="grade-summary" aria-live="polite">
        <div>Current grade<strong>{current === null ? '—' : current + '%'}</strong></div>
        <div className="grade-weight">{weight}% graded
          <div className="track"><div style={{ width: weight + '%', background: style.color }} /></div>
        </div>
      </div>
      {grades.length ? <>
        <div className="grade-row grade-labels"><span>Assessment</span><span>Weight</span><span>Score</span></div>
        {grades.map(grade => (
          <button className="grade-row" key={grade.id} onClick={() => setDraft({ initial: grade })}
            aria-label={`Edit ${grade.title}, weight ${grade.weight}%, score ${grade.score}%`}>
            <span>{grade.title}</span><span>{grade.weight}%</span><b>{grade.score}%</b><Pencil />
          </button>
        ))}
      </> : <p className="grade-empty">No grades yet</p>}
      {draft && <GradeEditor course={course} initial={draft.initial} close={() => setDraft(null)}
        save={next => { change(next); setDraft(null) }} />}
    </article>
  )
}

export function GradeTracker({ courses, change, manage }: {
  courses: Course[]
  change: (courses: Course[]) => void
  manage: () => void
}) {
  const visible = courses.filter(course => !course.hidden)
  return (
    <section className="grades" aria-labelledby="grades-heading">
      <div className="grade-head">
        <h2 id="grades-heading">Grade tracker</h2>
        <button className="btn" onClick={manage}><GraduationCap />Manage classes</button>
      </div>
      {visible.length ? <div className="grade-grid">
        {visible.map(course => <GradeCard key={course.id} course={course}
          change={grades => change(courses.map(c => c.id === course.id ? { ...c, grades } : c))} />)}
      </div> : <p className="grade-empty">Add or show a class to start tracking grades.</p>}
    </section>
  )
}
