// 도서 검색. 앞에서부터 차례로 물어보고, 결과가 나온 곳의 답을 쓴다.
// 1) 카카오 책 검색: 한국 책이 가장 정확하다. 키를 숨기려고 Supabase Edge Function을 거쳐 부른다.
// 2) Google Books: 키 없이 쓸 수 있다. 다만 키 없는 요청은 하루 사용량이 다 차면 429로 막힌다.
// 3) Open Library: 2차 때 쓰던 공개 도서 API.
import { toIsbn } from '../lib/isbn.js'
import { functionsUrl, supabasePublishableKey } from '../lib/supabase.js'

const https = (url) => (url ? url.replace(/^http:\/\//, 'https://') : null)
const isbn13From = (list) => list?.find((n) => /^\d{13}$/.test(n)) ?? null

export const kakaoSource = {
  label: '카카오 책 검색',
  enabled: () => Boolean(functionsUrl),
  async search(query, { isbn, signal }) {
    const params = new URLSearchParams({ query })
    if (isbn) params.set('target', 'isbn')
    const res = await fetch(`${functionsUrl}/book-search?${params}`, {
      signal,
      headers: { apikey: supabasePublishableKey },
    })
    if (!res.ok) throw new Error(`카카오 검색 실패 (${res.status})`)
    const data = await res.json()
    return (data.documents ?? []).map((doc) => {
      const isbn13 = isbn13From(doc.isbn?.split(' '))
      return {
        id: `kakao:${isbn13 ?? doc.url ?? doc.title}`,
        title: doc.title,
        author: doc.authors?.join(', ') ?? '',
        pages: null, // 카카오 책 검색은 쪽수를 주지 않는다 → 담을 때 ISBN으로 찾아 채운다 (fillPages)
        coverUrl: https(doc.thumbnail) || null,
        isbn: isbn13,
        publisher: doc.publisher ?? '',
      }
    })
  },
}

export const googleSource = {
  label: 'Google Books',
  enabled: () => true,
  async search(query, { isbn, signal }) {
    const params = new URLSearchParams({
      q: isbn ? `isbn:${query}` : query,
      maxResults: '10',
      printType: 'books',
    })
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`, { signal })
    if (!res.ok) throw new Error(`Google Books 검색 실패 (${res.status})`)
    const data = await res.json()
    return (data.items ?? []).map((item) => {
      const info = item.volumeInfo ?? {}
      const isbn13 = info.industryIdentifiers?.find((x) => x.type === 'ISBN_13')?.identifier ?? null
      return {
        id: `google:${item.id}`,
        title: info.subtitle ? `${info.title}: ${info.subtitle}` : info.title,
        author: info.authors?.join(', ') ?? '',
        pages: info.pageCount || null,
        coverUrl: https(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
        isbn: isbn13,
        publisher: info.publisher ?? '',
      }
    })
  },
}

export const openLibrarySource = {
  label: 'Open Library',
  enabled: () => true,
  async search(query, { isbn, signal }) {
    const params = new URLSearchParams({
      q: isbn ? `isbn:${query}` : query,
      fields: 'key,title,author_name,number_of_pages_median,cover_i,isbn',
      limit: '10',
    })
    const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal })
    if (!res.ok) throw new Error(`Open Library 검색 실패 (${res.status})`)
    const data = await res.json()
    return (data.docs ?? []).map((doc) => ({
      id: `openlibrary:${doc.key}`,
      title: doc.title,
      author: doc.author_name?.[0] ?? '',
      pages: doc.number_of_pages_median ?? null,
      coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
      isbn: isbn ? query : isbn13From(doc.isbn),
      publisher: '',
    }))
  },
}

export const defaultSources = [kakaoSource, googleSource, openLibrarySource]

// 결과가 나온 첫 번째 검색처의 답을 쓴다. 모든 곳이 오류면 오류를 던져서 내장 목록으로 넘어가게 한다.
export async function searchBooks(keyword, { signal, sources = defaultSources } = {}) {
  const isbn = toIsbn(keyword)
  const query = isbn ?? keyword.trim()
  const active = sources.filter((s) => s.enabled())
  let failures = 0
  let lastError = null

  for (const source of active) {
    try {
      const books = await source.search(query, { isbn: Boolean(isbn), signal })
      if (books.length > 0) return { books: dedupe(books), source: source.label }
    } catch (err) {
      if (err.name === 'AbortError') throw err
      failures += 1
      lastError = err
    }
  }
  if (active.length > 0 && failures === active.length) throw lastError
  return { books: [], source: null }
}

function dedupe(books) {
  const seen = new Set()
  return books.filter((b) => {
    const key = b.isbn ?? b.id
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Open Library의 ISBN 정보에서 쪽수만 본다 (한국 책도 꽤 들어 있다)
async function openLibraryPages(isbn, signal) {
  const res = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { signal })
  if (!res.ok) throw new Error(`Open Library에 이 ISBN이 없음 (${res.status})`)
  const data = await res.json()
  const fromText = String(data.pagination ?? '').match(/(\d+)\s*(p\b|pages|쪽)/i)?.[1]
  const pages = Number(data.number_of_pages) || Number(fromText)
  if (!pages) throw new Error('쪽수 정보 없음')
  return pages
}

async function googlePages(isbn, signal) {
  const found = await googleSource.search(isbn, { isbn: true, signal })
  const pages = found.find((b) => b.pages)?.pages
  if (!pages) throw new Error('쪽수 정보 없음')
  return pages
}

// 카카오 결과처럼 쪽수가 없으면 ISBN으로 쪽수를 찾아 채운다.
// Open Library와 Google Books에 같이 물어보고 먼저 찾은 쪽을 쓴다. 둘 다 못 찾으면 그대로 둔다.
export async function fillPages(book, { timeout = 3000 } = {}) {
  if (book.pages || !book.isbn) return book
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const pages = await Promise.any([
      openLibraryPages(book.isbn, controller.signal),
      googlePages(book.isbn, controller.signal),
    ])
    return { ...book, pages }
  } catch {
    return book
  } finally {
    clearTimeout(timer)
    controller.abort() // 늦게 오는 나머지 요청은 기다리지 않는다
  }
}
