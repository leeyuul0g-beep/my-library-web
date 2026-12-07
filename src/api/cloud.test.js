import { describe, expect, it } from 'vitest'
import { bookToRow, recordToRow, rowToBook, rowToRecord } from './cloud.js'

describe('앱 데이터 ↔ DB 행 바꾸기', () => {
  it('책을 행으로 바꿨다가 되돌리면 그대로다', () => {
    const book = {
      id: 'b1', title: '데미안', author: '헤르만 헤세', pages: 248, currentPage: 100, color: 'ochre',
      coverUrl: null, isbn: '9788937460449', addedAt: '2026-10-02T09:00:00.000Z',
      updatedAt: '2026-12-07T01:02:03.456Z', deletedAt: null,
    }
    const row = bookToRow(book, 'user-1')
    expect(row).toMatchObject({ user_id: 'user-1', current_page: 100, cover_url: null })
    expect(rowToBook(row)).toEqual(book)
  })

  it('서버가 돌려준 시간 표기(+00:00)를 브라우저 표기(Z)로 맞춘다', () => {
    const record = rowToRecord({
      id: 'r1', book_id: 'b1', quote: '새는 알에서 나오려고 투쟁한다.', note: '', page: 98, photo_id: 'p1',
      created_at: '2026-10-05T12:00:00+00:00', updated_at: '2026-12-07T01:02:03.456+00:00', deleted_at: null,
    })
    expect(record.updatedAt).toBe('2026-12-07T01:02:03.456Z')
    expect(record.photoId).toBe('p1')
    expect(recordToRow(record, 'user-1')).toMatchObject({ book_id: 'b1', photo_id: 'p1', user_id: 'user-1' })
  })
})
