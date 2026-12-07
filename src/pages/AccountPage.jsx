import { useState } from 'react'
import { authErrorMessage, useAuth } from '../hooks/AuthContext.jsx'
import { useLibrary } from '../hooks/LibraryContext.jsx'

function statusText(status, lastSyncedAt) {
  if (status === 'syncing') return '서버와 맞추는 중…'
  if (status === 'error') return '서버에 저장하지 못했어요. 인터넷 연결을 확인해 주세요.'
  if (status === 'synced' && lastSyncedAt) {
    const time = new Date(lastSyncedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    return `${time}에 서버와 맞췄어요.`
  }
  return ''
}

export default function AccountPage() {
  const { user, ready, signIn, signUp } = useAuth()
  const { books, records, cloud } = useLibrary()
  const [mode, setMode] = useState('signin') // signin | signup
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (!cloud.enabled) {
    return (
      <div className="stack">
        <h1 className="page-title">계정</h1>
        <section className="card stack">
          <p>이 버전은 서버 설정이 없어서, 로그인 없이 이 기기에만 저장돼요.</p>
          <p className="muted small">.env에 Supabase 주소와 공개 키를 넣으면 로그인과 서버 저장이 켜져요.</p>
        </section>
      </div>
    )
  }

  if (!ready) return <p className="muted">확인하는 중…</p>

  if (user) {
    const onSignOut = async () => {
      setBusy(true)
      try {
        await cloud.signOutAndClear()
      } catch (err) {
        setError(authErrorMessage(err))
      } finally {
        setBusy(false)
      }
    }
    return (
      <div className="stack">
        <h1 className="page-title">계정</h1>
        <section className="card stack">
          <p className="eyebrow">로그인됨</p>
          <h2 className="account-email">{user.email}</h2>
          <p>
            책 {books.length}권 · 기록 {records.length}개가 서버에도 저장돼요.
            같은 계정으로 로그인하면 휴대폰과 PC에서 같은 서재를 볼 수 있어요.
          </p>
          <p className="muted small" role="status">{statusText(cloud.status, cloud.lastSyncedAt)}</p>
          {error && <p className="small error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn" onClick={cloud.syncNow} disabled={busy || cloud.status === 'syncing'}>지금 맞추기</button>
            <button className="link" onClick={onSignOut} disabled={busy}>로그아웃</button>
          </div>
          <p className="muted small">로그아웃하면 이 기기의 서재는 비워지고, 기록은 계정에 그대로 남아요.</p>
        </section>
      </div>
    )
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password)
      } else {
        const { needsConfirm } = await signUp(email.trim(), password)
        if (needsConfirm) setNotice('메일함에서 가입 확인 링크를 누른 뒤 로그인해 주세요.')
      }
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <h1 className="page-title">계정</h1>
      <form className="card stack" onSubmit={onSubmit}>
        <div className="segmented" role="tablist" aria-label="로그인 또는 가입">
          <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')}>로그인</button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>처음이에요</button>
        </div>
        <label className="field">
          <span className="small">이메일</span>
          <input className="input" type="email" autoComplete="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span className="small">비밀번호 (6자 이상)</span>
          <input className="input" type="password" minLength={6} required value={password}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="small error" role="alert">{error}</p>}
        {notice && <p className="small" role="status">{notice}</p>}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? '잠시만요…' : mode === 'signin' ? '로그인' : '가입하고 시작하기'}
        </button>
        <p className="muted small">
          로그인하면 지금 이 기기의 서재(책 {books.length}권)가 계정에 합쳐지고,
          휴대폰과 PC 어디서든 이어서 쓸 수 있어요. 로그인하지 않아도 이 기기에는 그대로 저장돼요.
        </p>
      </form>
    </div>
  )
}
