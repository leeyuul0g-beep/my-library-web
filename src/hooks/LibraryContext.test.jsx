import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from './AuthContext.jsx'
import { LibraryProvider, normalizeBooks, useLibrary } from './LibraryContext.jsx'

const wrapper = ({ children }) => (
  <AuthProvider>
    <LibraryProvider>{children}</LibraryProvider>
  </AuthProvider>
)

describe('서재 상태', () => {
  it('책을 담으면 고친 시각(updatedAt)이 붙는다', () => {
    const { result } = renderHook(() => useLibrary(), { wrapper })
    let created
    act(() => { created = result.current.addBook({ title: '긴긴밤', author: '루리', pages: 144 }) })
    expect(created.updatedAt).toEqual(expect.any(String))
    expect(created.deletedAt).toBeNull()
    expect(result.current.books[0].title).toBe('긴긴밤')
  })

  it('책을 지우면 목록에서 사라지지만, 지웠다는 표시는 남아서 다른 기기에도 전할 수 있다', () => {
    const { result } = renderHook(() => useLibrary(), { wrapper })
    act(() => result.current.removeBook('b1'))
    expect(result.current.books.find((b) => b.id === 'b1')).toBeUndefined()
    expect(result.current.records.find((r) => r.bookId === 'b1')).toBeUndefined()
    const saved = JSON.parse(localStorage.getItem('my-library:books'))
    expect(saved.find((b) => b.id === 'b1').deletedAt).toEqual(expect.any(String))
    const savedRecords = JSON.parse(localStorage.getItem('my-library:records'))
    expect(savedRecords.find((r) => r.bookId === 'b1').deletedAt).toEqual(expect.any(String))
  })

  it('진도를 바꾸면 고친 시각도 새로 바뀐다', () => {
    const { result } = renderHook(() => useLibrary(), { wrapper })
    const before = result.current.books.find((b) => b.id === 'b3').updatedAt
    act(() => result.current.updateProgress('b3', 120))
    const after = result.current.books.find((b) => b.id === 'b3')
    expect(after.currentPage).toBe(120)
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before))
  })

  it('2차 때 저장한 데이터(고친 시각 없음)도 읽을 수 있다', () => {
    const [book] = normalizeBooks([{ id: 'x', title: '옛날 책', pages: 100, addedAt: '2026-10-01T00:00:00.000Z' }])
    expect(book).toMatchObject({ updatedAt: '2026-10-01T00:00:00.000Z', deletedAt: null, currentPage: 0 })
  })

  it('로그인하지 않으면 서버 저장은 꺼져 있다', () => {
    const { result } = renderHook(() => useLibrary(), { wrapper })
    expect(result.current.cloud.enabled).toBe(false)
    expect(result.current.cloud.status).toBe('off')
  })
})
