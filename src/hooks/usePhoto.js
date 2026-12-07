import { useEffect, useState } from 'react'
import { getPhoto } from '../lib/photoStore.js'
import { downloadPhoto } from '../api/cloud.js'
import { useAuth } from './AuthContext.jsx'

// 기록에 붙은 사진 주소를 돌려준다. 이 기기에 없으면 서버에서 받아 와서 저장해 둔다.
export default function usePhoto(photoId) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [state, setState] = useState({ url: null, status: photoId ? 'loading' : 'none' })

  useEffect(() => {
    if (!photoId) {
      setState({ url: null, status: 'none' })
      return undefined
    }
    let objectUrl = null
    let cancelled = false
    setState({ url: null, status: 'loading' })
    ;(async () => {
      let blob = await getPhoto(photoId).catch(() => null)
      if (!blob && userId) blob = await downloadPhoto(userId, photoId).catch(() => null)
      if (cancelled) return
      if (blob) {
        objectUrl = URL.createObjectURL(blob)
        setState({ url: objectUrl, status: 'ready' })
      } else {
        setState({ url: null, status: 'missing' })
      }
    })()
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photoId, userId])

  return state
}
