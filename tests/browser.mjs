import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { fromCsv } from '../src/assignments.ts'

const url = new URL('../dist/index.html', import.meta.url).href
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
let browser
before(async () => { browser = await chromium.launch({ channel: 'chrome' }) })
after(async () => { await browser?.close() })

async function open(t) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 960 } })
  page.setDefaultTimeout(4000)
  t.after(() => page.close())
  await page.goto(url)
  await page.waitForSelector('.task')
  return page
}

async function waitForSave(page) {
  await button(page, 'CSV file options').click()
  await page.getByText('CSV file in browser storage').waitFor()
  await page.keyboard.press('Escape')
}

test('grades stay with each class across weeks, edits, hiding, reload and CSV restore', async t => {
  const page = await open(t)
  const tracker = page.getByRole('region', { name: 'Grade tracker' })
  const dialog = page.getByRole('dialog')
  await button(tracker, 'Manage classes').click()
  for (const name of ['Calculus', 'Physics']) {
    await dialog.getByLabel('Class name').fill(name)
    await button(dialog, 'Add class').click()
  }
  await button(dialog, 'Done').click()
  const current = () => tracker.locator('.grade-summary strong').allTextContents()
  assert.deepEqual(await current(), ['—', '—'])
  async function add(course, name, score, weight) {
    await button(tracker, 'Add grade for ' + course).click()
    await dialog.getByLabel('Assessment name').fill(name)
    await dialog.getByLabel('Score (%)').fill(score)
    await dialog.getByLabel('Weight (%)').fill(weight)
    await button(dialog, 'Save grade').click()
  }
  await add('Calculus', 'Quiz', '90', '10')
  await add('Calculus', 'Exam', '70', '30')
  await add('Physics', 'Lab', '0', '12.5')
  assert.deepEqual(await current(), ['75%', '0%'])
  await button(page, 'Next week').click()
  await button(page, 'List view').click()
  assert.deepEqual(await current(), ['75%', '0%'])
  await tracker.getByRole('button', { name: /Edit Exam/ }).click()
  await dialog.getByLabel('Weight (%)').fill('91')
  assert.ok(await button(dialog, 'Save changes').isDisabled())
  await dialog.getByLabel('Weight (%)').fill('90')
  await button(dialog, 'Save changes').click()
  assert.deepEqual(await current(), ['72%', '0%'])
  assert.ok(await button(tracker, 'Add grade for Calculus').isDisabled())
  await button(tracker, 'Manage classes').click()
  await button(dialog, 'Edit Calculus').click()
  await dialog.getByLabel('Class name').fill('Math')
  await button(dialog, 'Save changes').click()
  await button(dialog, 'Hide Math').click()
  await button(dialog, 'Done').click()
  await waitForSave(page)
  await page.reload()
  await tracker.waitFor()
  assert.deepEqual(await current(), ['0%'])
  assert.equal(await tracker.getByText('Math').count(), 0)
  await button(tracker, 'Manage classes').click()
  await button(dialog, 'Show Math').click()
  await button(dialog, 'Done').click()
  assert.deepEqual(await current(), ['72%', '0%'])
  await button(page, 'CSV file options').click()
  const downloading = page.waitForEvent('download')
  await button(page, 'Download CSV').click()
  const buffer = await readFile(await (await downloading).path())
  await tracker.getByRole('button', { name: /Edit Exam/ }).click()
  await button(dialog, 'Delete grade').click()
  await button(dialog, 'Delete').click()
  assert.deepEqual(await current(), ['90%', '0%'])
  await page.locator('input[type=file]').setInputFiles({ buffer, name: 'grades.csv', mimeType: 'text/csv' })
  await button(dialog, 'Import CSV').click()
  assert.deepEqual(await current(), ['72%', '0%'])
  await button(page, 'Use dark mode').click()
  for (const width of [320, 390, 700, 1080]) {
    await page.setViewportSize({ width, height: 700 })
    assert.ok(await tracker.evaluate(el => el.scrollWidth <= el.clientWidth))
  }
})

test('classes can be renamed, hidden and restored without losing prior assignments', async t => {
  const page = await open(t)
  await button(page, 'Classes').click()
  await page.getByLabel('Class name').fill('CSC207')
  await button(page, 'Code').click()
  await button(page, 'Teal').click()
  await button(page, 'Add class').click()
  await button(page, 'Done').click()
  await button(page, 'Add assignment for Saturday').click()
  const picker = page.locator('#class-picker')
  await page.getByLabel('Title').fill('Lab 7')
  await picker.selectOption({ label: 'CSC207' })
  const id = await picker.inputValue()
  await button(page, 'Create assignment').click()
  await button(page, 'Classes').click()
  await button(page, 'Edit CSC207').click()
  assert.equal(await button(page, 'Code').getAttribute('aria-pressed'), 'true')
  assert.equal(await button(page, 'Teal').getAttribute('aria-pressed'), 'true')
  await button(page, 'Brain').click()
  await page.getByLabel('Custom color').fill('#aabbcc')
  await page.getByLabel('Class name').fill('Software Design')
  await button(page, 'Save changes').click()
  await button(page, 'Hide Software Design').click()
  await button(page, 'Done').click()
  await waitForSave(page)
  await page.reload()
  const card = page.locator('.task-title').filter({ hasText: 'Lab 7' })
  assert.equal(await card.locator('.course-badge').getAttribute('data-icon'), 'Brain')
  assert.equal(await card.locator('.course-badge').evaluate(el => el.style.backgroundColor), 'rgb(170, 187, 204)')
  await card.click()
  assert.equal(await picker.inputValue(), id)
  await page.getByLabel('Notes (optional)').fill('Updated after the semester')
  await button(page, 'Save changes').click()
  assert.equal(await card.locator('small').innerText(), 'Software Design')
  await button(page, 'New assignment').click()
  assert.deepEqual(await picker.locator('option').allTextContents(), ['No class'])
  await button(page.getByRole('dialog'), 'Manage classes').click()
  await button(page, 'Show Software Design').click()
  await button(page, 'Done').click()
  await picker.selectOption({ label: 'Software Design' })
  assert.equal(await picker.inputValue(), id)
})

test('offline assignment editing, CSV persistence, validation and re-import', async t => {
  const page = await open(t)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await button(page, 'CSV file options').click()
  await button(page, 'Remove examples').click()
  await button(page, 'Remove examples').click()
  await waitForSave(page)
  await page.reload()
  await page.waitForSelector('.day')
  assert.equal(await page.locator('.task').count(), 0)

  await button(page, 'Add assignment for Wednesday').click()
  const dialog = page.getByRole('dialog')
  const title = 'Read "Units 1, 2"'
  const notes = 'Café, 2pm\nReview "practice" questions'
  await dialog.getByLabel('Title').fill(title)
  await dialog.getByLabel('Time (optional)').fill('12:45')
  await dialog.getByLabel('Notes (optional)').fill(notes)
  await button(dialog, 'Assessment').click()
  await button(dialog, 'In progress').click()
  await button(dialog, 'Create assignment').click()
  assert.ok((await page.locator('.day').nth(2).innerText()).includes(title))
  await page.locator('.task-status').click()
  await button(page.locator('.popup'), 'Complete').click()
  await waitForSave(page)
  await page.reload()
  await button(page, title).click()
  assert.equal(await dialog.getByLabel('Notes (optional)').inputValue(), notes)
  assert.equal(await button(dialog, 'Complete').getAttribute('aria-pressed'), 'true')
  assert.equal(await button(dialog, 'Assessment').getAttribute('aria-pressed'), 'true')
  assert.equal(await dialog.getByLabel('Time (optional)').inputValue(), '12:45')
  await dialog.getByLabel('Due date').fill('2032-02-29')
  await button(dialog, 'Save changes').click()
  assert.equal(await page.locator('.task').count(), 1)
  assert.equal(await page.locator('.progress-stats strong').innerText(), '100%')
  await waitForSave(page)

  await button(page, 'CSV file options').click()
  const downloading = page.waitForEvent('download')
  await button(page, 'Download CSV').click()
  const download = await downloading
  const csv = await readFile(await download.path())
  const [item] = fromCsv(csv.toString())
  assert.equal(item.dueDate, '2032-02-29')
  assert.equal(item.notes, notes)
  assert.equal(item.title, title)
  assert.equal(download.suggestedFilename(), 'assignments.csv')

  const upload = buffer => page.locator('input[type=file]').setInputFiles({
    buffer, name: 'board.csv', mimeType: 'text/csv',
  })
  await upload(Buffer.from('invalid csv'))
  await page.getByText(/Use a CSV/).waitFor()
  assert.equal(await page.locator('.task').count(), 1)
  await button(page, 'Dismiss').click()
  await page.locator('.more').click()
  await button(page, 'Delete').click()
  await button(dialog, 'Delete').click()
  assert.equal(await page.locator('.task').count(), 0)
  await upload(csv)
  await button(dialog, 'Import CSV').click()
  assert.equal(await page.locator('.task-title').innerText(), title)
  assert.deepEqual(errors, [])
})

test('week navigation, layout, filters and status controls fit small and square windows', async t => {
  const page = await open(t)
  for (const [width, height] of [[320, 650], [390, 844], [466, 740], [700, 700], [720, 720],
    [800, 800], [850, 850], [960, 960], [1080, 960], [1280, 720], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    const problems = await page.evaluate(() => {
      const errors = []
      if (document.body.scrollWidth > innerWidth) errors.push('horizontal scroll')
      const week = document.querySelector('.week').getBoundingClientRect()
      if (innerWidth >= 700 && week.bottom > innerHeight + 1) errors.push('week exceeds first screen')
      if (document.querySelector('.grades').getBoundingClientRect().top < week.bottom) errors.push('grade overlap')
      for (const element of document.querySelectorAll('.task')) {
        const status = element.querySelector('.task-status').getBoundingClientRect()
        const time = element.querySelector('.due-time').getBoundingClientRect()
        if (status.right > element.getBoundingClientRect().right || time.right > status.left + 1)
          errors.push(element.innerText)
      }
      return errors
    })
    assert.deepEqual(problems, [], 'Layout at ' + width + ' × ' + height + ': ' + problems.join(', '))
  }
  await button(page, 'Next week').click()
  assert.equal(await page.locator('.task').count(), 0)
  await button(page, 'Today').click()
  await button(page, 'Filter assignments').click()
  await button(page.locator('.filters'), 'Complete').click()
  assert.equal(await page.locator('.task').count(), 4)
  await button(page.locator('.filters'), 'Assessment').click()
  assert.equal(await page.locator('.task').count(), 1)
  await page.keyboard.press('Escape')
  await button(page, 'List view').click()
  await page.locator('.task-status').click()
  await button(page.locator('.popup'), 'To do').click()
  assert.equal(await page.locator('.task').count(), 0)
})

test('secure origin stores a CSV and writes edits to a second file handle', async t => {
  const page = await browser.newPage()
  t.after(() => page.close())
  page.setDefaultTimeout(4000)
  await page.route('https://unihub.test/', route => route.fulfill({ path: 'dist/index.html' }))
  // Use a real browser-private file handle in place of native picker interaction.
  await page.addInitScript(() => {
    window.showSaveFilePicker = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('copy.csv', { create: true })
  })
  await page.goto('https://unihub.test/')
  await button(page, 'CSV file options').click()
  await button(page, 'Auto-save to disk…').click()
  await page.locator('.task-status').first().click()
  await button(page.locator('.popup'), 'To do').click()
  await waitForSave(page)
  const [board, copy] = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('unihub')
    const read = async (directory, name) => (await (await directory.getFileHandle(name)).getFile()).text()
    return Promise.all([read(dir, 'assignments.csv'), read(root, 'copy.csv')])
  })
  assert.equal(board, copy)
  assert.equal(fromCsv(board)[0].status, 'To do')
})

test('widget deck rotates on click and every 30s, previews next week, and shows Mississauga weather', async t => {
  const page = await browser.newPage({ viewport: { width: 960, height: 960 } })
  page.setDefaultTimeout(4000)
  t.after(() => page.close())
  await page.clock.install()
  await page.route('https://api.open-meteo.com/**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      current: { temperature_2m: -2.2, apparent_temperature: -6.4, weather_code: 2, wind_speed_10m: 15.1 },
      daily: { temperature_2m_max: [1.4], temperature_2m_min: [-5.8], precipitation_probability_max: [35] },
    }),
  }))
  await page.goto(url)
  await page.waitForSelector('.widget-deck')

  // No cartoon cat illustration in Weekly progress.
  assert.equal(await page.locator('.study-cat').count(), 0)
  const deck = page.locator('.widget-deck')
  assert.equal(await deck.getAttribute('data-widget'), 'progress')

  // Create a class so we can verify class badges and names render in the Next week widget.
  await button(page, 'Classes').click()
  await page.getByLabel('Class name').fill('Calculus')
  await button(page, 'Calculator').click()
  await button(page, 'Orange').click()
  await button(page, 'Add class').click()
  await button(page, 'Done').click()

  // Add assignments next week across severities/dates to verify priority-then-date order.
  await button(page, 'Next week').click()
  const dialog = page.getByRole('dialog')
  await button(page, 'Add assignment for Monday').click()
  await dialog.getByLabel('Title').fill('Reading notes')
  await dialog.locator('#class-picker').selectOption({ label: 'Calculus' })
  await button(dialog, 'Weekly').click()
  await button(dialog, 'Create assignment').click()
  await button(page, 'Add assignment for Thursday').click()
  await dialog.getByLabel('Title').fill('Linear algebra quiz')
  await dialog.locator('#class-picker').selectOption({ label: 'Calculus' })
  await button(dialog, 'Assessment').click()
  await button(dialog, 'Create assignment').click()
  await button(page, 'Add assignment for Tuesday').click()
  await dialog.getByLabel('Title').fill('Lab report')
  await dialog.locator('#class-picker').selectOption({ label: 'Calculus' })
  await button(dialog, 'Assignment').click()
  await button(dialog, 'Create assignment').click()
  await button(page, 'Today').click()

  // Click card to rotate: progress -> next -> weather -> progress.
  await deck.click()
  assert.equal(await deck.getAttribute('data-widget'), 'next')
  assert.deepEqual(await deck.locator('.next-title').allInnerTexts(), [
    'Linear algebra quiz', 'Lab report', 'Reading notes',
  ])
  assert.deepEqual(await deck.locator('.next-course').allInnerTexts(), [
    'Calculus', 'Calculus', 'Calculus',
  ])
  assert.equal(await deck.locator('.next-course .course-badge[data-icon="Calculator"]').count(), 3)

  // Verify no overflow on square viewports with 3 classed next-week rows.
  for (const [width, height] of [[700, 700], [800, 800], [960, 960]]) {
    await page.setViewportSize({ width, height })
    const overflow = await page.evaluate(() =>
      document.body.scrollWidth > innerWidth || document.querySelector('.week').getBoundingClientRect().bottom > innerHeight + 1,
    )
    assert.equal(overflow, false, `Next week widget overflowed at ${width}x${height}`)
  }

  await deck.click()
  assert.equal(await deck.getAttribute('data-widget'), 'weather')
  await page.getByText('Mississauga').waitFor()
  await page.getByText('-2°C').waitFor()
  await page.getByText('Partly cloudy').waitFor()

  // Verify no overflow on square viewports for weather widget.
  for (const [width, height] of [[700, 700], [800, 800], [960, 960]]) {
    await page.setViewportSize({ width, height })
    const overflow = await page.evaluate(() =>
      document.body.scrollWidth > innerWidth || document.querySelector('.week').getBoundingClientRect().bottom > innerHeight + 1,
    )
    assert.equal(overflow, false, `Weather widget overflowed at ${width}x${height}`)
  }

  // Click again wraps back to progress, then 30s timer auto-rotates to next.
  await deck.click()
  assert.equal(await deck.getAttribute('data-widget'), 'progress')
  await page.clock.runFor(30_000)
  assert.equal(await deck.getAttribute('data-widget'), 'next')

  // Clicking "Open week" inside the next-week preview navigates to next week without rotating away.
  await page.locator('.widget-link').click()
  assert.ok((await page.locator('.day').nth(3).innerText()).includes('Linear algebra quiz'))
})
