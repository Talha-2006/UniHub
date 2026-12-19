import { dateKey, examples, parseBoard, toCsv, type Assignment, type Course } from './assignments.ts'
import { createStore, get, set } from 'idb-keyval'

export const filename = 'assignments.csv'
const csvFile = (text: string) => new File(['\uFEFF', text], filename, { type: 'text/csv;charset=utf-8' })

async function write(handle: FileSystemFileHandle, csv: string) {
  const stream = await handle.createWritable()
  await stream.write(csvFile(csv))
  await stream.close()
}

async function storage() {
  let directory: FileSystemDirectoryHandle
  try {
    const root = await navigator.storage.getDirectory()
    directory = await root.getDirectoryHandle('unihub', { create: true })
  } catch {
    // Directly opened HTML can store a File in IndexedDB even when OPFS is blocked.
    try {
      const db = createStore('unihub', 'files')
      const file = await get<File>(filename, db)
      return {
        file, persistent: true,
        persist: (text: string) => set(filename, csvFile(text), db),
      }
    } catch {
      return { file: undefined, persistent: false, persist: async () => {} }
    }
  }
  const handle = await directory.getFileHandle(filename, { create: true })
  return {
    file: await handle.getFile(), persistent: true,
    persist: (text: string) => write(handle, text),
  }
}

export async function openBoard() {
  const { file, persistent, persist } = await storage()
  const csv = await file?.text()
  const { items, courses } = csv ? parseBoard(csv) : { items: examples(dateKey()), courses: [] }
  if (!csv) await persist(toCsv(items))

  // Serialize rapid changes so an earlier save can't finish after a newer one.
  let pending = Promise.resolve()
  function save(items: Assignment[], courses: Course[], copy?: FileSystemFileHandle) {
    const text = toCsv(items, courses)
    const next = pending.then(async () => {
      await persist(text)
      if (copy) await write(copy, text)
    })
    pending = next.catch(() => {})
    return next
  }
  return { items, courses, persistent, save }
}

export type Board = Awaited<ReturnType<typeof openBoard>>

export async function chooseCopy() {
  return window.showSaveFilePicker({
    suggestedName: filename,
    types: [{ description: 'CSV file', accept: { 'text/csv': ['.csv'] } }],
  })
}

export function downloadCsv(items: Assignment[], courses: Course[]) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(csvFile(toCsv(items, courses)))
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
