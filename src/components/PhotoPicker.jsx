import { useRef, useState } from 'react'
import { compressImage } from '../lib/imageResize.js'
import { deletePhoto, putPhoto } from '../lib/photoStore.js'
import { newId } from '../lib/id.js'
import usePhoto from '../hooks/usePhoto.js'

// 기록 쓰기에서 밑줄 친 페이지 사진을 붙인다 (휴대폰에서는 카메라나 앨범을 고를 수 있다)
export default function PhotoPicker({ photoId, onChange }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { url } = usePhoto(photoId)

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const blob = await compressImage(file)
      const id = newId()
      await putPhoto(id, blob)
      if (photoId) deletePhoto(photoId).catch(() => {})
      onChange(id)
    } catch (err) {
      setError(err?.message || '사진을 붙이지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    deletePhoto(photoId).catch(() => {})
    onChange(null)
  }

  return (
    <div className="photo-picker">
      {photoId ? (
        <div className="photo-preview">
          {url ? <img src={url} alt="붙인 사진 미리보기" /> : <span className="muted small">사진 준비 중…</span>}
          <button type="button" className="link small" onClick={remove}>사진 빼기</button>
        </div>
      ) : (
        <button type="button" className="chip" onClick={() => inputRef.current?.click()} disabled={busy}>
          {busy ? '사진 줄이는 중…' : '사진 붙이기'}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={onFile} aria-label="기록에 붙일 사진" />
      {error && <p className="small error" role="alert">{error}</p>}
    </div>
  )
}
