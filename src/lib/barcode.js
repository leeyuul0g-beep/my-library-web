// 바코드 읽기 도구를 고른다.
// 크롬(안드로이드) 등은 브라우저에 들어 있는 BarcodeDetector를 쓰고,
// 없으면(아이폰 사파리 등) ZXing 라이브러리를 그때 불러와서 쓴다.

const MAX_WIDTH = 1280

export async function createBarcodeReader() {
  const native = await createNativeReader()
  if (native) return native
  return createZxingReader()
}

async function createNativeReader() {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return null
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats()
    if (!formats.includes('ean_13')) return null
    const detector = new window.BarcodeDetector({ formats: ['ean_13'] })
    return {
      name: 'native',
      async read(source) {
        const found = await detector.detect(source)
        return found[0]?.rawValue ?? null
      },
    }
  } catch {
    return null
  }
}

// 책 바코드(EAN-13)만 찾도록 알려 주면 더 빠르고 정확하다
export async function zxingHints() {
  const { BarcodeFormat, DecodeHintType } = await import('@zxing/library')
  return new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]],
    [DecodeHintType.TRY_HARDER, true],
  ])
}

export async function createZxingReader() {
  const [{ BrowserMultiFormatReader }, hints] = await Promise.all([import('@zxing/browser'), zxingHints()])
  const reader = new BrowserMultiFormatReader(hints)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })

  return {
    name: 'zxing',
    async read(source) {
      const width = source.videoWidth || source.naturalWidth || source.width
      const height = source.videoHeight || source.naturalHeight || source.height
      if (!width || !height) return null
      const scale = Math.min(1, MAX_WIDTH / width)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
      try {
        return reader.decodeFromCanvas(canvas).getText()
      } catch {
        return null // 이번 화면에서는 못 찾음
      }
    },
  }
}
