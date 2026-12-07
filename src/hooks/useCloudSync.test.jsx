import { act, renderHook, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import useCloudSync from './useCloudSync.js'
import { fetchLibrary, pushBooks, pushRecords, uploadPhoto } from '../api/cloud.js'

// 진짜 서버 대신 흉내 낸 Supabase와 저장 함수로 동기화 규칙만 확인한다
vi.mock('../lib/supabase.js', () => {
  const channel = { on: () => channel, subscribe: () => channel }
  return { supabase: { channel: () => channel, removeChannel: () => {} }, cloudEnabled: true, functionsUrl: null, supabasePublishableKey: null }
})
vi.mock('../api/cloud.js', () => ({
  fetchLibrary: vi.fn(),
  pushBooks: vi.fn(async () => {}),
  pushRecords: vi.fn(async () => {}),
  uploadPhoto: vi.fn(async () => true),
}))

const at = (min) => new Date(Date.UTC(2026, 11, 7, 9, min)).toISOString()
const book = (id, min, extra = {}) => ({ id, title: id, pages: 100, currentPage: 0, addedAt: at(0), updatedAt: at(min), deletedAt: null, ...extra })

function useHarness({ userId, books: b0 = [], records: r0 = [], owner: o0 = null }) {
  const [books, setBooks] = useState(b0)
  const [records, setRecords] = useState(r0)
  const [owner, setOwner] = useState(o0)
  const sync = useCloudSync({ userId, books, records, setBooks, setRecords, owner, setOwner })
  return { books, records, owner, sync }
}

beforeEach(() => vi.clearAllMocks())

describe('서버와 맞추기', () => {
  it('로그인하면 이 기기에만 있는 책은 올리고, 서버에만 있는 책은 받는다', async () => {
    fetchLibrary.mockResolvedValue({ books: [book('server-only', 2)], records: [] })
    const { result } = renderHook(() => useHarness({ userId: 'u1', books: [book('device-only', 1)] }))

    await waitFor(() => expect(result.current.sync.status).toBe('synced'))
    expect(result.current.books.map((b) => b.id).sort()).toEqual(['device-only', 'server-only'])
    expect(pushBooks).toHaveBeenCalledWith([expect.objectContaining({ id: 'device-only' })], 'u1')
    expect(result.current.owner).toBe('u1')
  })

  it('다른 계정의 서재가 이 기기에 남아 있으면 섞지 않고 비운 뒤 받는다', async () => {
    fetchLibrary.mockResolvedValue({ books: [book('mine', 2)], records: [] })
    const { result } = renderHook(() => useHarness({ userId: 'u1', owner: 'someone-else', books: [book('not-mine', 5)] }))

    await waitFor(() => expect(result.current.sync.status).toBe('synced'))
    expect(result.current.books.map((b) => b.id)).toEqual(['mine'])
    expect(pushBooks).toHaveBeenCalledWith([], 'u1')
  })

  it('사진이 붙은 기록은 사진을 먼저 올리고 기록을 올린다', async () => {
    fetchLibrary.mockResolvedValue({ books: [], records: [] })
    const record = { id: 'r1', bookId: 'b1', quote: '문장', photoId: 'p1', createdAt: at(1), updatedAt: at(1), deletedAt: null }
    const { result } = renderHook(() => useHarness({ userId: 'u1', records: [record] }))

    await waitFor(() => expect(result.current.sync.status).toBe('synced'))
    expect(uploadPhoto).toHaveBeenCalledWith('u1', 'p1')
    expect(uploadPhoto.mock.invocationCallOrder[0]).toBeLessThan(pushRecords.mock.invocationCallOrder[0])
  })

  it('서버에 닿지 못하면 상태가 오류가 되고, 다시 맞추면 회복한다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    fetchLibrary.mockRejectedValueOnce(new Error('offline'))
    const { result } = renderHook(() => useHarness({ userId: 'u1' }))
    await waitFor(() => expect(result.current.sync.status).toBe('error'))

    fetchLibrary.mockResolvedValue({ books: [], records: [] })
    await act(() => result.current.sync.syncNow())
    expect(result.current.sync.status).toBe('synced')
    warn.mockRestore()
  })

  it('로그인하지 않으면 서버에 묻지 않는다', () => {
    const { result } = renderHook(() => useHarness({ userId: null, books: [book('a', 1)] }))
    expect(result.current.sync.status).toBe('off')
    expect(fetchLibrary).not.toHaveBeenCalled()
  })
})
