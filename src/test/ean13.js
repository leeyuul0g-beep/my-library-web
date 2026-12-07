// 테스트용: ISBN 13자리로 진짜 EAN-13 바코드 그림(흑백 밝기 배열)을 그린다
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

export function ean13Modules(code) {
  const d = [...code].map(Number)
  const parity = PARITY[d[0]]
  let bits = '101'
  for (let i = 1; i <= 6; i += 1) bits += (parity[i - 1] === 'L' ? L : G)[d[i]]
  bits += '01010'
  for (let i = 7; i <= 12; i += 1) bits += R[d[i]]
  bits += '101'
  return bits
}

export function renderEan13(code, { moduleWidth = 3, height = 120, quiet = 12 } = {}) {
  const bits = '0'.repeat(quiet) + ean13Modules(code) + '0'.repeat(quiet)
  const width = bits.length * moduleWidth
  const data = new Uint8ClampedArray(width * height).fill(255)
  for (let x = 0; x < width; x += 1) {
    if (bits[Math.floor(x / moduleWidth)] === '1') {
      for (let y = 10; y < height - 10; y += 1) data[y * width + x] = 0
    }
  }
  return { width, height, data }
}
