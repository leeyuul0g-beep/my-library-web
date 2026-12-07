import { useEffect, useState } from 'react'

// 화면 너비 조건(예: PC 화면인지)을 알려 준다
export default function useMediaQuery(query) {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  const [matches, setMatches] = useState(get)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    onChange()
    list.addEventListener?.('change', onChange)
    return () => list.removeEventListener?.('change', onChange)
  }, [query])

  return matches
}

export const DESKTOP = '(min-width: 900px)'
export const TABLET = '(min-width: 600px)'
