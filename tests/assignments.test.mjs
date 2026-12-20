import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compareDue, comparePriorityThenDue, examples, fromCsv, monday, parseBoard, shiftDay, timeLabel, toCsv, weekTitle,
} from '../src/assignments.ts'
import { parseWeather, weatherSummary } from '../src/weather.ts'
import { gradeSummary } from '../src/grades.ts'

test('current grade normalizes partial weights, including zero scores and decimal weights', () => {
  assert.deepEqual(gradeSummary([]), { weight: 0, remaining: 100, current: null })
  assert.deepEqual(gradeSummary([{ score: 0, weight: 5 }]), { weight: 5, remaining: 95, current: 0 })
  assert.deepEqual(gradeSummary([{ score: 90, weight: 10 }, { score: 70, weight: 30 }]),
    { weight: 40, remaining: 60, current: 75 })
  assert.deepEqual(gradeSummary([{ score: 100, weight: 33.33 }, { score: 0, weight: 66.67 }]),
    { weight: 100, remaining: 0, current: 33.33 })
})

test('CSV preserves per-class grades and checks links, scores and total weights', () => {
  const courses = [
    { id: 'one', name: 'CS', hidden: true, grades: [
      { id: 'quiz', title: '=Quiz, "1"', score: 0, weight: 5.5 },
      { id: 'exam', title: 'Exam', score: 81.75, weight: 94.5 },
    ] },
    { id: 'two', name: 'Math', hidden: false, grades: [{ id: 'lab', title: 'Lab', score: 100, weight: 20 }] },
  ]
  const items = [{ ...examples('2026-12-18')[0], classId: 'two' }]
  const csv = toCsv(items, courses)
  assert.ok(csv.includes("'=Quiz"))
  assert.deepEqual(parseBoard(csv), { items, courses })
  const [header, ...rows] = csv.split('\r\n')
  assert.deepEqual(parseBoard([header, ...rows.slice(3), ...rows.slice(0, 3)].join('\n')), { items, courses })
  assert.throws(() => parseBoard(csv.replace('81.75,94.5', '81.75,95')), /exceed/)
  for (const bad of [',10', '101,10', '-1,10', '8,0', 'abc,10', '8,0.001', '8,']) {
    assert.throws(() => parseBoard(csv.replace('81.75,94.5', bad)), /Invalid grade/)
  }
  assert.throws(() => parseBoard(csv.replace('exam,Exam', 'quiz,Exam')), /Invalid grade/)
  assert.throws(() => parseBoard(csv.replace('one,CS', 'other,CS')), /missing class/)
})

test('CSV preserves class links, hidden and unused classes, and supports legacy boards', () => {
  const courses = [
    { id: 'cs', name: 'Software, Design', hidden: true, color: '#008855', icon: 'Code' },
    { id: 'math', name: 'Calculus', hidden: false },
  ]
  const items = [{ ...examples('2026-12-18')[0], classId: 'cs' }]
  assert.deepEqual(parseBoard(toCsv(items, courses)), { items, courses })
  assert.deepEqual(parseBoard(toCsv([], courses)), { items: [], courses })
  assert.throws(() => parseBoard(toCsv(items, [])), /missing class/)
  const legacy = parseBoard('title,dueDate,status,severity\nQuiz,2026-12-18,Complete,Assessment')
  assert.deepEqual(legacy.courses, [])
  assert.equal(legacy.items[0].classId, undefined)
})

test('weeks start on Monday across year, leap day and DST boundaries', () => {
  assert.equal(monday('2027-01-03'), '2026-12-28')
  assert.equal(weekTitle('2026-12-28'), 'December 28, 2026 – January 3, 2027')
  assert.equal(weekTitle('2024-02-26'), 'February 26 – March 3, 2024')
  assert.equal(shiftDay('2026-03-08', 1), '2026-03-09')
  assert.equal(shiftDay('2026-11-01', -1), '2026-10-31')
})

test('sorts local deadlines by date and time with untimed items last', () => {
  const data = ['12:00', '', '00:00', '14:30'].map(dueTime => ({ dueDate: '2026-11-01', dueTime }))
  assert.deepEqual(data.sort(compareDue).map(row => timeLabel(row.dueTime)),
    ['12:00 AM', '12:00 PM', '2:30 PM', 'All day'])
})

test('sorts next-week items by priority (Assessment, Assignment, Weekly) then chronologically', () => {
  const items = [
    { title: 'Weekly early', severity: 'Weekly', dueDate: '2026-12-21', dueTime: '09:00' },
    { title: 'Assignment late', severity: 'Assignment', dueDate: '2026-12-24', dueTime: '23:59' },
    { title: 'Assessment late', severity: 'Assessment', dueDate: '2026-12-25', dueTime: '17:00' },
    { title: 'Assessment early', severity: 'Assessment', dueDate: '2026-12-23', dueTime: '10:00' },
    { title: 'Assignment early', severity: 'Assignment', dueDate: '2026-12-22', dueTime: '12:00' },
  ]
  assert.deepEqual(items.sort(comparePriorityThenDue).map(item => item.title), [
    'Assessment early', 'Assessment late', 'Assignment early', 'Assignment late', 'Weekly early',
  ])
})

test('CSV preserves empty boards and quoted, multiline and spreadsheet-sensitive cells', () => {
  assert.deepEqual(fromCsv(toCsv([])), [])
  const items = examples('2026-12-18')
  items[0].notes = 'Read "Ch. 4", then\nsubmit café ☕'
  items[1].title = '=SUM(1,2)'
  items[2].notes = "'=SUM(1,2)"
  items[3].notes = '- Fix citations\n- Revise the outline'
  const csv = toCsv(items)
  assert.ok(csv.includes("'=SUM(1,2)"))
  assert.deepEqual(fromCsv('\uFEFF' + csv), items)
})

test('accepts reordered columns and optional fields, rejects incomplete or invalid data', () => {
  const raw = 'severity,dueDate,status,title\nAssessment,2028-02-29,In progress,Final'
  const [row] = fromCsv(raw)
  assert.ok(row.id)
  assert.equal(row.dueTime, '')
  assert.equal(row.notes, '')
  assert.throws(() => fromCsv(raw.replace('2028', '2027')))
  assert.throws(() => fromCsv(raw.replace('Assessment', 'Invalid')))
  assert.throws(() => fromCsv(raw.replace('In progress', 'Invalid')))
  assert.throws(() => fromCsv(raw.replace('title', 'description')))
  assert.throws(() => fromCsv(toCsv([row, row])))
})

test('parses Mississauga Open-Meteo weather payload and maps WMO codes', () => {
  const parsed = parseWeather({
    current: { temperature_2m: -1.6, apparent_temperature: -5.4, weather_code: 73, wind_speed_10m: 14.2 },
    daily: { temperature_2m_max: [1.1], temperature_2m_min: [-6.2], precipitation_probability_max: [45] },
  }, 1234)
  assert.deepEqual(parsed, {
    temp: -1.6, feelsLike: -5.4, code: 73, wind: 14.2, high: 1.1, low: -6.2, precip: 45, updatedAt: 1234,
  })
  assert.deepEqual(weatherSummary(0), { label: 'Clear sky', kind: 'sun' })
  assert.deepEqual(weatherSummary(73), { label: 'Snow', kind: 'snow' })
  assert.deepEqual(weatherSummary(95), { label: 'Thunderstorm', kind: 'storm' })
  assert.equal(parseWeather({ current: {} }), null)
})
