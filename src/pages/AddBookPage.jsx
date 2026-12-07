import { lazy, Suspense, useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLibrary } from '../hooks/LibraryContext.jsx'
import useBookSearch from '../hooks/useBookSearch.js'
import { fillPages } from '../api/bookSearch.js'
import { looksLikeIsbn, toIsbn } from '../lib/isbn.js'

// 바코드 읽기 도구는 크기가 커서, '바코드 찍기'를 눌렀을 때만 불러온다
const BarcodeScanner = lazy(() => import('../components/BarcodeScanner.jsx'))

const COLORS = ['ochre', 'sage', 'rose', 'cream', 'brown', 'navy']

export default function AddBookPage() {
  const { addBook } = useLibrary()
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [form, setForm] = useState({ title: '', author: '', pages: '' })
  const [scanning, setScanning] = useState(false)
  const [scanned, setScanned] = useState('')
  const [savingId, setSavingId] = useState(null)
  const { results, status, source } = useBookSearch(keyword)

  const save = async (book, key = 'form') => {
    setSavingId(key)
    const color = COLORS[Math.floor(Math.random() * COLORS.length)]
    const filled = await fillPages(book)
    const { id: _searchId, publisher: _publisher, ...rest } = filled
    const created = addBook({ ...rest, pages: Number(filled.pages) || 200, color })
    navigate('/', { state: { openId: created.id } })
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    save({ title: form.title.trim(), author: form.author.trim(), pages: form.pages })
  }

  const onDetected = useCallback((isbn) => {
    setScanning(false)
    setScanned(isbn)
    setKeyword(isbn)
  }, [])

  const isbn = toIsbn(keyword)

  return (
    <div className="stack">
      <h1 className="page-title">책 담기</h1>

      <div className="add-layout">
        <section className="card stack">
          <h2>검색해서 담기</h2>
          <div className="search-row">
            <input
              className="input"
              placeholder="제목, 저자 또는 ISBN(바코드 숫자)"
              value={keyword}
              onChange={(e) => { setKeyword(e.target.value); setScanned('') }}
            />
            <button className="btn small" type="button" onClick={() => setScanning((s) => !s)} aria-expanded={scanning}>
              바코드 찍기
            </button>
          </div>

          {scanning && (
            <Suspense fallback={<p className="muted small">카메라 준비 중…</p>}>
              <BarcodeScanner onDetected={onDetected} onClose={() => setScanning(false)} />
            </Suspense>
          )}

          {scanned && <p className="small notice">바코드에서 ISBN {scanned}을(를) 읽었어요.</p>}
          {!scanned && isbn && <p className="muted small">ISBN으로 찾는 중이에요.</p>}
          {!isbn && looksLikeIsbn(keyword) && (
            <p className="muted small">ISBN 숫자가 맞지 않아요. 바코드 아래 숫자를 다시 확인해 주세요.</p>
          )}
          {status === 'loading' && <p className="muted small">찾는 중…</p>}
          {status === 'offline' && <p className="muted small">인터넷 연결이 없어 예시 목록에서 찾았어요.</p>}
          {status === 'done' && results.length === 0 && (
            <p className="muted small">검색 결과가 없어요. 직접 입력해 주세요.</p>
          )}
          <ul className="results">
            {results.map((book) => (
              <li key={book.id}>
                {book.coverUrl
                  ? <img className="result-cover" src={book.coverUrl} alt="" loading="lazy" />
                  : <div className="result-cover placeholder" aria-hidden="true" />}
                <div className="result-info">
                  <strong>{book.title}</strong>
                  <span className="muted small">
                    {[book.author, book.publisher, book.pages && `${book.pages}쪽`].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <button className="btn small" onClick={() => save(book, book.id)} disabled={savingId !== null}>
                  {savingId === book.id ? '담는 중…' : '담기'}
                </button>
              </li>
            ))}
          </ul>
          {source && <p className="muted small">도서 정보: {source}</p>}
        </section>

        <form className="card stack" onSubmit={onSubmit}>
          <h2>직접 입력하기</h2>
          <input className="input" placeholder="제목 (필수)" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className="input" placeholder="저자" value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })} />
          <input className="input" type="number" min="1" placeholder="전체 쪽수" value={form.pages}
            onChange={(e) => setForm({ ...form, pages: e.target.value })} />
          <button className="btn" type="submit" disabled={savingId !== null}>서재에 꽂기</button>
        </form>
      </div>
    </div>
  )
}
