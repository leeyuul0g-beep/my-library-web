import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

const AuthContext = createContext({ user: null, ready: true })

// 이메일·비밀번호 로그인 (Supabase Auth)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!supabase)

  useEffect(() => {
    if (!supabase) return undefined
    // 같은 사람이면 객체를 바꾸지 않아서, 토큰이 갱신될 때마다 화면이 다시 동기화되지 않게 한다
    const keep = (next) => setUser((prev) => (prev?.id === next?.id ? prev : next))
    supabase.auth.getSession().then(({ data }) => {
      keep(data.session?.user ?? null)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => keep(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  const signUp = async (email, password) => {
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
    return { needsConfirm: !data.session }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  return (
    <AuthContext.Provider value={{ user, ready, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

// Supabase 오류 문구를 쉬운 한국어로 바꾼다
export function authErrorMessage(error) {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase()
  if (text.includes('invalid login') || text.includes('invalid_credentials')) return '이메일이나 비밀번호가 맞지 않아요.'
  if (text.includes('already registered') || text.includes('user_already_exists')) return '이미 가입한 이메일이에요. 로그인해 주세요.'
  if (text.includes('at least') || text.includes('weak_password')) return '비밀번호는 6자 이상으로 정해 주세요.'
  if (text.includes('not confirmed')) return '메일함에서 가입 확인 링크를 먼저 눌러 주세요.'
  if (text.includes('rate limit') || text.includes('too many')) return '시도가 많았어요. 잠시 뒤에 다시 해 주세요.'
  if (text.includes('invalid') && text.includes('email')) return '이메일 주소를 다시 확인해 주세요.'
  if (text.includes('fetch') || text.includes('network')) return '인터넷 연결을 확인해 주세요.'
  return '문제가 생겼어요. 잠시 뒤에 다시 해 주세요.'
}
