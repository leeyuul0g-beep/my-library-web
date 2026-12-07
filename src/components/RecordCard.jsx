import { useState } from 'react'
import usePhoto from '../hooks/usePhoto.js'

function RecordPhoto({ photoId }) {
  const { url, status } = usePhoto(photoId)
  const [open, setOpen] = useState(false)
  if (status === 'none') return null
  if (status !== 'ready') {
    return (
      <p className="record-photo placeholder muted small">
        {status === 'loading' ? '사진 불러오는 중…' : '사진을 불러올 수 없어요'}
      </p>
    )
  }
  return (
    <button
      type="button"
      className={`record-photo ${open ? 'is-open' : ''}`}
      onClick={() => setOpen((o) => !o)}
      aria-label={open ? '사진 작게 보기' : '사진 크게 보기'}
    >
      <img src={url} alt="기록에 붙인 사진" />
    </button>
  )
}

export default function RecordCard({ record, bookTitle, onDelete }) {
  const date = new Date(record.createdAt).toLocaleDateString('ko-KR')
  return (
    <article className="record">
      <blockquote>“{record.quote}”</blockquote>
      {record.note && <p className="record-note">{record.note}</p>}
      {record.photoId && <RecordPhoto photoId={record.photoId} />}
      <footer className="muted small">
        {bookTitle && <span>{bookTitle} · </span>}
        {record.page ? `${record.page}쪽 · ` : ''}{date}
        {onDelete && <button className="link small" onClick={() => onDelete(record.id)}>삭제</button>}
      </footer>
    </article>
  )
}
