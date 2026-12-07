import { describe, expect, it } from 'vitest'
import { isbn10to13, isbnFromBarcode, isValidIsbn10, isValidIsbn13, looksLikeIsbn, toIsbn } from './isbn.js'

describe('ISBN 다루기', () => {
  it('하이픈과 띄어쓰기를 빼고 13자리 ISBN을 알아본다', () => {
    expect(toIsbn('978-89-364-3359-8')).toBe('9788936433598')
    expect(toIsbn(' 978 8936433598 ')).toBe('9788936433598')
  })

  it('10자리 ISBN은 13자리로 바꾼다', () => {
    expect(isValidIsbn10('8936433598')).toBe(true)
    expect(isbn10to13('8936433598')).toBe('9788936433598')
    expect(toIsbn('89-364-3359-8')).toBe('9788936433598')
  })

  it('마지막 X가 들어간 10자리 ISBN도 받는다', () => {
    expect(isValidIsbn10('080442957X')).toBe(true)
    expect(toIsbn('0-8044-2957-X')).toBe('9780804429573')
  })

  it('검증 숫자가 틀리면 ISBN으로 보지 않는다', () => {
    expect(isValidIsbn13('9788936433597')).toBe(false)
    expect(toIsbn('9788936433597')).toBeNull()
    expect(looksLikeIsbn('9788936433597')).toBe(true)
  })

  it('보통 검색어는 ISBN이 아니다', () => {
    expect(toIsbn('데미안')).toBeNull()
    expect(toIsbn('1984')).toBeNull()
    expect(looksLikeIsbn('데미안')).toBe(false)
  })

  it('카메라로 읽은 바코드는 978·979로 시작하는 책 바코드만 받는다', () => {
    expect(isbnFromBarcode('9788936433598')).toBe('9788936433598')
    expect(isbnFromBarcode('9791190090018')).toBe('9791190090018')
    expect(isbnFromBarcode('8801234567893')).toBeNull() // 과자 같은 일반 상품 바코드
    expect(isbnFromBarcode('9788936433597')).toBeNull() // 잘못 읽힌 바코드
  })
})
