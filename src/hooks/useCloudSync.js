import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { applyRemote, diffById } from '../lib/merge.js'
import { clearPhotos, deletePhoto } from '../lib/photoStore.js'
import { fetchLibrary, pushBooks, pushRecords, uploadPhoto } from '../api/cloud.js'

const UPLOADED_KEY = 'my-library:uploaded-photos'

const loadUploaded = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(UPLOADED_KEY) || '[]'))
  } catch {
    return new Set()
  }
}

// 로그인하면 이 기기의 서재와 서버를 맞춘다.
// 1) 서버에서 내 책·기록을 받고 2) 더 새것끼리 합친 뒤 3) 이 기기 쪽이 새것인 것만 올린다.
export default function useCloudSync({ userId, books, records, setBooks, setRecords, owner, setOwner }) {
  const [status, setStatus] = useState('off') // off | syncing | synced | error
  const [lastSyncedAt, setLastSyncedAt] = useState(null)

  // 비동기 작업 중에도 가장 최근 목록을 보도록 ref에 둔다
  const booksRef = useRef(books)
  const recordsRef = useRef(records)
  booksRef.current = books
  recordsRef.current = records

  const running = useRef(null)
  const queued = useRef(false)
  const timer = useRef(null)
  const lastStart = useRef(0)
  const uploaded = useRef(loadUploaded())

  const markUploaded = (photoId) => {
    uploaded.current.add(photoId)
    localStorage.setItem(UPLOADED_KEY, JSON.stringify([...uploaded.current]))
  }

  const syncNow = useCallback(async () => {
    if (!supabase || !userId) return false
    if (running.current) {
      queued.current = true
      return running.current
    }
    lastStart.current = Date.now()
    const job = (async () => {
      setStatus('syncing')
      try {
        const remote = await fetchLibrary()
        const b = diffById(booksRef.current, remote.books)
        const r = diffById(recordsRef.current, remote.records)

        setBooks((prev) => applyRemote(prev, b.fromRemote))
        setRecords((prev) => applyRemote(prev, r.fromRemote))
        // 다른 기기에서 지운 기록의 사진은 이 기기에서도 치운다
        r.fromRemote.filter((rec) => rec.deletedAt && rec.photoId).forEach((rec) => deletePhoto(rec.photoId).catch(() => {}))

        await pushBooks(b.toPush, userId)
        // 사진을 먼저 올리고 기록을 올려야, 다른 기기가 기록을 받았을 때 사진도 받을 수 있다
        for (const rec of r.toPush) {
          if (rec.photoId && !rec.deletedAt && !uploaded.current.has(rec.photoId)) {
            if (await uploadPhoto(userId, rec.photoId)) markUploaded(rec.photoId)
          }
        }
        await pushRecords(r.toPush, userId)

        setStatus('synced')
        setLastSyncedAt(new Date().toISOString())
        return true
      } catch (err) {
        console.warn('동기화 실패', err)
        setStatus('error')
        return false
      }
    })()
    running.current = job
    try {
      return await job
    } finally {
      running.current = null
      if (queued.current) {
        queued.current = false
        syncNow()
      }
    }
  }, [userId, setBooks, setRecords])

  // 책이나 기록을 바꾼 뒤 1.2초 동안 더 바뀌는 게 없으면 올린다
  const requestSync = useCallback(
    (delay = 1200) => {
      if (!userId) return
      clearTimeout(timer.current)
      timer.current = setTimeout(syncNow, delay)
    },
    [userId, syncNow],
  )

  // 로그인했을 때: 다른 계정의 서재가 이 기기에 남아 있으면 섞지 않고 비운 뒤 받는다
  useEffect(() => {
    if (!userId) {
      setStatus('off')
      return
    }
    if (owner && owner !== userId) {
      booksRef.current = []
      recordsRef.current = []
      setBooks([])
      setRecords([])
      clearPhotos().catch(() => {})
      uploaded.current = new Set()
      localStorage.removeItem(UPLOADED_KEY)
    }
    if (owner !== userId) setOwner(userId)
    syncNow()
    // owner는 로그인 순간의 값만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  // 다른 기기에서 바꾸면 Supabase Realtime이 알려 준다 → 바로 받아 온다
  useEffect(() => {
    if (!supabase || !userId) return undefined
    const onChange = () => requestSync(400)
    const channel = supabase
      .channel(`library-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'books', filter: `user_id=eq.${userId}` }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `user_id=eq.${userId}` }, onChange)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, requestSync])

  // 화면으로 돌아오거나 인터넷이 다시 연결되면, 그리고 1분마다 한 번 맞춘다
  useEffect(() => {
    if (!userId) return undefined
    const soft = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastStart.current < 3000) return
      syncNow()
    }
    window.addEventListener('focus', soft)
    window.addEventListener('online', soft)
    document.addEventListener('visibilitychange', soft)
    const interval = setInterval(soft, 60000)
    return () => {
      window.removeEventListener('focus', soft)
      window.removeEventListener('online', soft)
      document.removeEventListener('visibilitychange', soft)
      clearInterval(interval)
      clearTimeout(timer.current)
    }
  }, [userId, syncNow])

  // 로그아웃할 때 이 기기에 남은 서재를 비운다 (다음 사람이 보지 못하게)
  const clearLocal = useCallback(async () => {
    booksRef.current = []
    recordsRef.current = []
    setBooks([])
    setRecords([])
    setOwner(null)
    uploaded.current = new Set()
    localStorage.removeItem(UPLOADED_KEY)
    await clearPhotos().catch(() => {})
  }, [setBooks, setRecords, setOwner])

  return { status, lastSyncedAt, syncNow, requestSync, clearLocal }
}
