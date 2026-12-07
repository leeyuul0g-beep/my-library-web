import { describe, expect, it } from 'vitest'
import { BinaryBitmap, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } from '@zxing/library'
import { zxingHints } from './barcode.js'
import { isbnFromBarcode } from './isbn.js'
import { renderEan13 } from '../test/ean13.js'

async function decode(code) {
  const { width, height, data } = renderEan13(code)
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(data, width, height)))
  const reader = new MultiFormatReader()
  return reader.decode(bitmap, await zxingHints()).getText()
}

describe('바코드 읽기 (ZXing)', () => {
  it('책 바코드 그림에서 ISBN을 읽는다', async () => {
    const text = await decode('9788936433598')
    expect(text).toBe('9788936433598')
    expect(isbnFromBarcode(text)).toBe('9788936433598')
  })

  it('979로 시작하는 새 ISBN 바코드도 읽는다', async () => {
    expect(await decode('9791190090018')).toBe('9791190090018')
  })
})
