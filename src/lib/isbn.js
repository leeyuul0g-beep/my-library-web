// 책 뒷면 바코드 숫자(ISBN)를 다루는 함수들

// 하이픈과 띄어쓰기를 뺀다
export function cleanCode(text) {
  return String(text ?? '').replace(/[-\s]/g, '').toUpperCase()
}

// ISBN-13: 앞 12자리에 1, 3을 번갈아 곱한 합으로 마지막 자리(검증 숫자)를 확인한다
export function isValidIsbn13(code) {
  if (!/^\d{13}$/.test(code)) return false
  const sum = [...code.slice(0, 12)].reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === Number(code[12])
}

// ISBN-10: 10부터 1까지 곱한 합이 11로 나누어떨어져야 한다 (마지막 X는 10)
export function isValidIsbn10(code) {
  if (!/^\d{9}[\dX]$/.test(code)) return false
  const sum = [...code].reduce((acc, c, i) => acc + (c === 'X' ? 10 : Number(c)) * (10 - i), 0)
  return sum % 11 === 0
}

export function isbn10to13(isbn10) {
  const core = `978${isbn10.slice(0, 9)}`
  const sum = [...core].reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0)
  return core + ((10 - (sum % 10)) % 10)
}

// 검색창 글자가 올바른 ISBN이면 13자리로 바꿔 돌려주고, 아니면 null
export function toIsbn(text) {
  const code = cleanCode(text)
  if (isValidIsbn13(code)) return code
  if (isValidIsbn10(code)) return isbn10to13(code)
  return null
}

// 10자리나 13자리 숫자처럼 보이는지 (검증 숫자가 틀렸을 때 안내하려고 쓴다)
export function looksLikeIsbn(text) {
  return /^(\d{9}[\dX]|\d{13})$/.test(cleanCode(text))
}

// 카메라로 읽은 바코드가 책(978·979로 시작하는 EAN-13)일 때만 ISBN으로 받는다
export function isbnFromBarcode(rawValue) {
  const code = cleanCode(rawValue)
  return /^97[89]\d{10}$/.test(code) && isValidIsbn13(code) ? code : null
}
