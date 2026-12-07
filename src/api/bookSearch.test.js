import { afterEach, describe, expect, it, vi } from 'vitest'
import { fillPages, googleSource, kakaoSource, openLibrarySource, searchBooks } from './bookSearch.js'

const respond = (body, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body }))

afterEach(() => vi.unstubAllGlobals())

describe('검색처별 결과 정리', () => {
  it('카카오 결과에서 13자리 ISBN, 저자, 표지를 꺼낸다', async () => {
    vi.stubGlobal('fetch', respond({
      documents: [{
        title: '미움받을 용기',
        authors: ['기시미 이치로', '고가 후미타케'],
        isbn: '8996991341 9788996991342',
        thumbnail: 'http://search1.kakaocdn.net/thumb.jpg',
        publisher: '인플루엔셜',
        url: 'https://search.daum.net/x',
      }],
    }))
    const [book] = await kakaoSource.search('미움받을 용기', { isbn: false })
    expect(book).toMatchObject({
      title: '미움받을 용기',
      author: '기시미 이치로, 고가 후미타케',
      isbn: '9788996991342',
      coverUrl: 'https://search1.kakaocdn.net/thumb.jpg',
      pages: null,
    })
  })

  it('ISBN으로 찾을 때는 카카오에 isbn 대상으로 묻는다', async () => {
    const fetchMock = respond({ documents: [] })
    vi.stubGlobal('fetch', fetchMock)
    await kakaoSource.search('9788936433598', { isbn: true })
    expect(fetchMock.mock.calls[0][0]).toContain('target=isbn')
  })

  it('Google Books 결과에서 쪽수와 https 표지를 꺼낸다', async () => {
    vi.stubGlobal('fetch', respond({
      items: [{
        id: 'g1',
        volumeInfo: {
          title: '데미안',
          authors: ['헤르만 헤세'],
          pageCount: 248,
          imageLinks: { thumbnail: 'http://books.google.com/cover.jpg' },
          industryIdentifiers: [{ type: 'ISBN_10', identifier: '8937460440' }, { type: 'ISBN_13', identifier: '9788937460449' }],
        },
      }],
    }))
    const [book] = await googleSource.search('데미안', { isbn: false })
    expect(book).toMatchObject({ title: '데미안', pages: 248, isbn: '9788937460449', coverUrl: 'https://books.google.com/cover.jpg' })
  })

  it('Open Library 결과도 같은 모양으로 바꾼다', async () => {
    vi.stubGlobal('fetch', respond({
      docs: [{ key: '/works/1', title: 'Demian', author_name: ['Hermann Hesse'], number_of_pages_median: 171, cover_i: 42, isbn: ['0060931914', '9780060931919'] }],
    }))
    const [book] = await openLibrarySource.search('Demian', { isbn: false })
    expect(book).toMatchObject({ title: 'Demian', author: 'Hermann Hesse', pages: 171, isbn: '9780060931919' })
    expect(book.coverUrl).toContain('/b/id/42-M.jpg')
  })
})

describe('여러 검색처를 차례로 묻기', () => {
  const source = (label, impl) => ({ label, enabled: () => true, search: vi.fn(impl) })

  it('앞 검색처가 실패하면 다음 검색처의 결과를 쓴다', async () => {
    const kakao = source('카카오', async () => { throw new Error('down') })
    const google = source('Google', async () => [{ id: 'g', title: '아몬드', isbn: '1' }])
    const result = await searchBooks('아몬드', { sources: [kakao, google] })
    expect(result.source).toBe('Google')
    expect(result.books).toHaveLength(1)
  })

  it('앞 검색처에 결과가 없어도 다음 검색처를 묻는다', async () => {
    const kakao = source('카카오', async () => [])
    const google = source('Google', async () => [{ id: 'g', title: '아몬드' }])
    expect((await searchBooks('아몬드', { sources: [kakao, google] })).source).toBe('Google')
  })

  it('첫 검색처에 결과가 있으면 뒤 검색처는 묻지 않는다', async () => {
    const kakao = source('카카오', async () => [{ id: 'k', title: '아몬드' }])
    const google = source('Google', async () => [])
    await searchBooks('아몬드', { sources: [kakao, google] })
    expect(google.search).not.toHaveBeenCalled()
  })

  it('모든 검색처가 실패하면 오류를 내서 내장 목록으로 넘어가게 한다', async () => {
    const a = source('A', async () => { throw new Error('a') })
    const b = source('B', async () => { throw new Error('b') })
    await expect(searchBooks('아몬드', { sources: [a, b] })).rejects.toThrow('b')
  })

  it('ISBN을 넣으면 13자리로 바꿔서 ISBN 검색으로 묻는다', async () => {
    const kakao = source('카카오', async () => [])
    await searchBooks('89-364-3359-8', { sources: [kakao] })
    expect(kakao.search).toHaveBeenCalledWith('9788936433598', expect.objectContaining({ isbn: true }))
  })

  it('같은 ISBN 책이 여러 번 나오면 하나만 남긴다', async () => {
    const kakao = source('카카오', async () => [
      { id: 'k1', title: '데미안', isbn: '9788937460449' },
      { id: 'k2', title: '데미안', isbn: '9788937460449' },
    ])
    expect((await searchBooks('데미안', { sources: [kakao] })).books).toHaveLength(1)
  })
})

describe('쪽수 채우기', () => {
  // 주소에 따라 다른 답을 주는 가짜 fetch
  const byHost = (answers) => vi.fn(async (url) => {
    const answer = Object.entries(answers).find(([host]) => String(url).includes(host))?.[1]
    if (!answer) return { ok: false, status: 404, json: async () => ({}) }
    return { ok: answer.status === undefined, status: answer.status ?? 200, json: async () => answer.body }
  })

  it('쪽수가 없는 책은 ISBN으로 Open Library에서 쪽수를 찾아 채운다', async () => {
    const fetch = byHost({
      'openlibrary.org/isbn/9788936434120': { body: { title: '소년이 온다', number_of_pages: 215 } },
      'googleapis.com': { status: 429, body: { error: { code: 429 } } },
    })
    vi.stubGlobal('fetch', fetch)
    const book = await fillPages({ title: '소년이 온다', isbn: '9788936434120', pages: null })
    expect(book.pages).toBe(215)
  })

  it('Open Library에 없으면 Google Books의 쪽수를 쓴다', async () => {
    vi.stubGlobal('fetch', byHost({
      'googleapis.com': { body: { items: [{ id: 'g', volumeInfo: { title: '데미안', pageCount: 248 } }] } },
    }))
    const book = await fillPages({ title: '데미안', isbn: '9788937460449', pages: null })
    expect(book.pages).toBe(248)
  })

  it('Open Library의 쪽수 글자(247 p.)도 읽는다', async () => {
    vi.stubGlobal('fetch', byHost({
      'openlibrary.org': { body: { title: '채식주의자', pagination: '247 p. ;' } },
    }))
    const book = await fillPages({ title: '채식주의자', isbn: '9788936433598', pages: null })
    expect(book.pages).toBe(247)
  })

  it('찾지 못하면 원래 책 정보를 그대로 둔다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const book = { title: '데미안', isbn: '9788937460449', pages: null }
    expect(await fillPages(book)).toBe(book)
  })
})
