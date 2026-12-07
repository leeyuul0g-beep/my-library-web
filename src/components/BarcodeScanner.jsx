import { useEffect, useRef, useState } from 'react'
import { createBarcodeReader } from '../lib/barcode.js'
import { isbnFromBarcode } from '../lib/isbn.js'

// 카메라로 책 뒷면 바코드를 비추면 ISBN을 읽는다.
// 카메라를 쓸 수 없으면 '사진으로 찍기'로 찍은 사진에서 읽는다.
export default function BarcodeScanner({ onDetected, onClose }) {
  const videoRef = useRef(null)
  const fileRef = useRef(null)
  const readerRef = useRef(null)
  const stopRef = useRef(() => {})
  const onDetectedRef = useRef(onDetected)
  onDetectedRef.current = onDetected
  const [message, setMessage] = useState('카메라를 켜는 중…')
  const [live, setLive] = useState(false)

  const getReader = async () => {
    if (!readerRef.current) readerRef.current = await createBarcodeReader()
    return readerRef.current
  }

  const finish = (isbn) => {
    stopRef.current()
    onDetectedRef.current(isbn)
  }

  useEffect(() => {
    // 이번에 켠 카메라만 끄도록, 켤 때마다 따로 표시를 둔다 (빨리 열고 닫아도 카메라가 남지 않게)
    let cancelled = false
    let timer = null
    let stream = null
    const stop = () => {
      cancelled = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
    stopRef.current = stop

    const start = async () => {
      const reader = await getReader()
      if (cancelled) return
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage('이 브라우저에서는 카메라를 바로 쓸 수 없어요. ‘사진으로 찍기’를 눌러 주세요.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch (err) {
        if (cancelled) return
        setMessage(
          err?.name === 'NotAllowedError'
            ? '카메라 권한을 허용해 주세요. 안 되면 ‘사진으로 찍기’를 눌러 주세요.'
            : '카메라를 열 수 없어요. ‘사진으로 찍기’를 눌러 주세요.',
        )
        return
      }
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const video = videoRef.current
      video.srcObject = stream
      await Promise.resolve().then(() => video.play()).catch(() => {})
      if (cancelled) return
      setLive(true)
      setMessage('책 뒷면 바코드를 네모 안에 맞춰 주세요.')

      const tick = async () => {
        if (cancelled) return
        const raw = video.readyState >= 2 ? await reader.read(video).catch(() => null) : null
        if (cancelled) return
        const isbn = raw && isbnFromBarcode(raw)
        if (isbn) {
          finish(isbn)
          return
        }
        if (raw) setMessage('책 바코드(978이나 979로 시작)를 비춰 주세요.')
        timer = setTimeout(tick, 200)
      }
      tick()
    }

    start().catch(() => {
      if (!cancelled) setMessage('바코드 읽기 도구를 불러오지 못했어요. 숫자를 직접 입력해 주세요.')
    })
    return stop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMessage('사진에서 바코드를 찾는 중…')
    try {
      const reader = await getReader()
      const bitmap = await createImageBitmap(file)
      const raw = await reader.read(bitmap)
      bitmap.close?.()
      const isbn = raw && isbnFromBarcode(raw)
      if (isbn) finish(isbn)
      else setMessage('사진에서 책 바코드를 찾지 못했어요. 바코드만 크게, 밝은 곳에서 찍어 주세요.')
    } catch {
      setMessage('사진을 열 수 없어요. 다른 사진으로 해 주세요.')
    }
  }

  return (
    <div className="scanner" role="group" aria-label="바코드 찍기">
      <div className={`scanner-view ${live ? 'is-live' : ''}`}>
        <video ref={videoRef} playsInline muted aria-label="카메라 화면" />
        <div className="scanner-guide" aria-hidden="true" />
      </div>
      <p className="small" role="status">{message}</p>
      <div className="row">
        <button className="btn small" type="button" onClick={() => fileRef.current?.click()}>사진으로 찍기</button>
        <button className="link" type="button" onClick={() => { stopRef.current(); onClose() }}>닫기</button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={onFile}
        aria-label="바코드 사진 고르기"
      />
    </div>
  )
}
