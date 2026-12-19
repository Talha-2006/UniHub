import test from 'node:test'
import assert from 'node:assert/strict'
import { compareDue, examples, fromCsv, monday, shiftDay, timeLabel, toCsv, weekTitle } from '../src/assignments.ts'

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
