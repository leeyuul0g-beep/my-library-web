// 사진을 긴 쪽 1280px, JPEG로 줄여서 저장 공간과 업로드 시간을 아낀다
export async function compressImage(file, { maxSize = 1280, quality = 0.8 } = {}) {
  const source = await loadImage(file)
  const scale = Math.min(1, maxSize / Math.max(source.width, source.height))
  const width = Math.round(source.width * scale)
  const height = Math.round(source.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(source, 0, 0, width, height)
  source.close?.()

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('사진을 바꾸지 못했어요.'))),
      'image/jpeg',
      quality,
    )
  })
}

// 휴대폰 사진의 회전 정보(EXIF)를 반영해서 연다
async function loadImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // 일부 브라우저는 옵션을 모르므로 img 태그로 다시 연다
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error('이 사진 형식은 열 수 없어요. JPG나 PNG로 골라 주세요.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
