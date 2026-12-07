import { Fragment, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useLibrary } from '../hooks/LibraryContext.jsx'
import useMediaQuery, { DESKTOP, TABLET } from '../hooks/useMediaQuery.js'
import Spine from '../components/Spine.jsx'
import Drawer from '../components/Drawer.jsx'

// PC 화면 오른쪽: 읽는 중인 책과 지난 기록 한 줄
function ShelfAside({ books, records }) {
  const reading = books.filter((b) => b.currentPage > 0 && b.currentPage < b.pages).slice(0, 3)
  const quote = useMemo(
    () => (records.length ? records[Math.floor(Math.random() * records.length)] : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [records.length],
  )
  const titleOf = (bookId) => books.find((b) => b.id === bookId)?.title ?? ''
  return (
    <aside className="shelf-aside stack" aria-label="요약">
      <section className="card stack">
        <h2>읽는 중</h2>
        {reading.length === 0 && <p className="muted small">읽는 중인 책이 없어요.</p>}
        {reading.map((b) => (
          <Link key={b.id} to={`/books/${b.id}`} className="reading-item">
            <span>{b.title}</span>
            <span className="meter" aria-label={`${Math.round((b.currentPage / b.pages) * 100)}% 읽음`}>
              <span style={{ width: `${Math.round((b.currentPage / b.pages) * 100)}%` }} />
            </span>
          </Link>
        ))}
      </section>
      {quote && (
        <section className="revisit">
          <p className="eyebrow">지난 기록 한 줄</p>
          <blockquote className="aside-quote">“{quote.quote}”</blockquote>
          <p className="muted small">{titleOf(quote.bookId)}</p>
        </section>
      )}
    </aside>
  )
}

export default function ShelfPage() {
  const { books, records } = useLibrary()
  const location = useLocation()
  // 방금 담은 책이면 그 책의 서랍을 열어 둔 채로 보여 준다
  const [selectedId, setSelectedId] = useState(location.state?.openId ?? null)
  const desktop = useMediaQuery(DESKTOP)
  const tablet = useMediaQuery(TABLET)
  const perRow = desktop ? 10 : tablet ? 7 : 4

  if (books.length === 0) {
    return (
      <div className="empty">
        <p>아직 꽂힌 책이 없어요.</p>
        <Link to="/add" className="btn">첫 책 담기</Link>
      </div>
    )
  }

  // 책을 한 줄에 perRow권씩 나눈다 (PC에서는 한 줄에 더 많이)
  const rows = []
  for (let i = 0; i < books.length; i += perRow) rows.push(books.slice(i, i + perRow))

  const selected = books.find((b) => b.id === selectedId)

  return (
    <div className="shelf-layout">
      <div>
        <p className="muted small">전체 {books.length}권</p>
        {rows.map((row, idx) => (
          <Fragment key={idx}>
            <div className="shelf-row" data-testid="shelf-row">
              {row.map((book) => (
                <Spine
                  key={book.id}
                  book={book}
                  selected={book.id === selectedId}
                  onClick={() => setSelectedId(book.id === selectedId ? null : book.id)}
                />
              ))}
            </div>
            {selected && row.includes(selected) && (
              <Drawer
                book={selected}
                recordCount={records.filter((r) => r.bookId === selected.id).length}
                onClose={() => setSelectedId(null)}
              />
            )}
          </Fragment>
        ))}
      </div>
      {desktop && <ShelfAside books={books} records={records} />}
    </div>
  )
}
