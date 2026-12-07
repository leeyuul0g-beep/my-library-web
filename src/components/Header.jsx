import { Link, NavLink } from 'react-router-dom'
import { useLibrary } from '../hooks/LibraryContext.jsx'
import { useAuth } from '../hooks/AuthContext.jsx'

const SYNC_LABEL = { syncing: '저장 중', synced: '저장됨', error: '연결 확인' }

// 로그인했을 때만 서버 저장 상태를 작게 보여 준다
function SyncBadge() {
  const { cloud } = useLibrary()
  const { user } = useAuth()
  const label = SYNC_LABEL[cloud.status]
  if (!cloud.enabled || !user || !label) return null
  return (
    <Link to="/account" className={`sync-badge is-${cloud.status}`} role="status" aria-label={`서버 저장 상태: ${label}`}>
      {label}
    </Link>
  )
}

export default function Header({ desktop = false }) {
  const { mono, toggleMono } = useLibrary()
  return (
    <header className="header">
      <div className="brand">
        <Link to="/" className="logo">내 서재</Link>
        <SyncBadge />
      </div>
      {desktop && (
        <nav className="top-nav" aria-label="주요 화면">
          <NavLink to="/" end>서재</NavLink>
          <NavLink to="/records">기록</NavLink>
          <NavLink to="/account">계정</NavLink>
        </nav>
      )}
      <div className="header-actions">
        <button className="chip" onClick={toggleMono} aria-pressed={mono}>
          {mono ? '컬러' : '흑백'}
        </button>
        <Link to="/add" className="chip">책 담기</Link>
      </div>
    </header>
  )
}
