import { createContext, useContext, useMemo } from 'react'
import useLocalStorage from './useLocalStorage.js'
import useCloudSync from './useCloudSync.js'
import { useAuth } from './AuthContext.jsx'
import { sampleBooks, sampleRecords } from '../data/samples.js'
import { deletePhoto } from '../lib/photoStore.js'
import { removeRemotePhoto } from '../api/cloud.js'
import { cloudEnabled } from '../lib/supabase.js'
import { newId } from '../lib/id.js'

const LibraryContext = createContext(null)

const now = () => new Date().toISOString()
const OLD_DATA_TIME = '2026-11-01T00:00:00.000Z'

// 2차 때 저장한 데이터에는 updatedAt·deletedAt이 없어서 채워 준다
export const normalizeBooks = (list) =>
  (Array.isArray(list) ? list : []).map((b) => ({
    currentPage: 0,
    deletedAt: null,
    ...b,
    updatedAt: b.updatedAt ?? b.addedAt ?? OLD_DATA_TIME,
  }))

export const normalizeRecords = (list) =>
  (Array.isArray(list) ? list : []).map((r) => ({
    note: '',
    page: null,
    photoId: null,
    deletedAt: null,
    ...r,
    updatedAt: r.updatedAt ?? r.createdAt ?? OLD_DATA_TIME,
  }))

const newestFirst = (key) => (a, b) => (Date.parse(b[key] ?? '') || 0) - (Date.parse(a[key] ?? '') || 0)

export function LibraryProvider({ children }) {
  const { user, signOut } = useAuth()
  const userId = user?.id ?? null

  // 지운 책·기록도 deletedAt을 달아 남겨 둔다 → 다른 기기에도 '지웠다'는 사실을 전할 수 있다
  const [allBooks, setAllBooks] = useLocalStorage('my-library:books', sampleBooks, normalizeBooks)
  const [allRecords, setAllRecords] = useLocalStorage('my-library:records', sampleRecords, normalizeRecords)
  const [owner, setOwner] = useLocalStorage('my-library:owner', null)
  const [mono, setMono] = useLocalStorage('my-library:mono', false)

  const sync = useCloudSync({
    userId,
    books: allBooks,
    records: allRecords,
    setBooks: setAllBooks,
    setRecords: setAllRecords,
    owner,
    setOwner,
  })

  const books = useMemo(
    () => allBooks.filter((b) => !b.deletedAt).sort(newestFirst('addedAt')),
    [allBooks],
  )
  const records = useMemo(
    () => allRecords.filter((r) => !r.deletedAt).sort(newestFirst('createdAt')),
    [allRecords],
  )

  const addBook = (book) => {
    const stamp = now()
    const created = { id: newId(), currentPage: 0, addedAt: stamp, ...book, updatedAt: stamp, deletedAt: null }
    setAllBooks((prev) => [created, ...prev])
    sync.requestSync()
    return created
  }

  const updateBook = (bookId, patch) => {
    setAllBooks((prev) => prev.map((b) => (b.id === bookId ? { ...b, ...patch, updatedAt: now() } : b)))
    sync.requestSync()
  }

  const updateProgress = (bookId, currentPage) => updateBook(bookId, { currentPage })

  const removeBook = (bookId) => {
    const stamp = now()
    const gone = allRecords.filter((r) => r.bookId === bookId && !r.deletedAt)
    setAllBooks((prev) => prev.map((b) => (b.id === bookId ? { ...b, deletedAt: stamp, updatedAt: stamp } : b)))
    setAllRecords((prev) =>
      prev.map((r) => (r.bookId === bookId && !r.deletedAt ? { ...r, deletedAt: stamp, updatedAt: stamp } : r)),
    )
    gone.forEach(forgetPhoto)
    sync.requestSync()
  }

  const addRecord = (record) => {
    const stamp = now()
    setAllRecords((prev) => [
      { id: newId(), createdAt: stamp, note: '', page: null, photoId: null, ...record, updatedAt: stamp, deletedAt: null },
      ...prev,
    ])
    sync.requestSync()
  }

  const removeRecord = (recordId) => {
    const stamp = now()
    const target = allRecords.find((r) => r.id === recordId)
    setAllRecords((prev) => prev.map((r) => (r.id === recordId ? { ...r, deletedAt: stamp, updatedAt: stamp } : r)))
    if (target) forgetPhoto(target)
    sync.requestSync()
  }

  // 기록을 지우면 사진도 이 기기와 서버에서 지운다
  function forgetPhoto(record) {
    if (!record.photoId) return
    deletePhoto(record.photoId).catch(() => {})
    if (userId) removeRemotePhoto(userId, record.photoId).catch(() => {})
  }

  // 로그아웃: 마지막으로 한 번 올리고, 이 기기의 서재를 비운다
  const signOutAndClear = async () => {
    const saved = await sync.syncNow()
    if (!saved && !window.confirm('아직 서버에 올리지 못한 기록이 있을 수 있어요. 그래도 로그아웃할까요?')) return false
    await signOut()
    await sync.clearLocal()
    return true
  }

  const value = {
    books,
    records,
    mono,
    toggleMono: () => setMono((m) => !m),
    addBook,
    updateBook,
    updateProgress,
    removeBook,
    addRecord,
    removeRecord,
    cloud: {
      enabled: cloudEnabled,
      status: sync.status,
      lastSyncedAt: sync.lastSyncedAt,
      syncNow: sync.syncNow,
      signOutAndClear,
    },
  }
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary() {
  return useContext(LibraryContext)
}
