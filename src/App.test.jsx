import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Blob as NodeBlob } from 'node:buffer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pretendDesktop, renderApp } from './test/renderApp.jsx'
import { createBarcodeReader } from './lib/barcode.js'

vi.mock('./lib/imageResize.js', () => ({
  compressImage: vi.fn(async () => new NodeBlob(['jpeg-bytes'], { type: 'image/jpeg' })),
}))
vi.mock('./lib/barcode.js', () => ({
  createBarcodeReader: vi.fn(async () => ({ name: 'test', read: async () => '9788936433598' })),
}))

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete window.matchMedia
})

describe('책 담기', () => {
  it('직접 입력해서 담으면 서재에 꽂히고 그 책의 서랍이 열린다', async () => {
    const user = userEvent.setup()
    renderApp('/add')
    await user.type(screen.getByPlaceholderText('제목 (필수)'), '긴긴밤')
    await user.type(screen.getByPlaceholderText('저자'), '루리')
    await user.type(screen.getByPlaceholderText('전체 쪽수'), '144')
    await user.click(screen.getByRole('button', { name: '서재에 꽂기' }))

    expect(await screen.findByRole('button', { name: /긴긴밤/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '긴긴밤' })).toBeInTheDocument()
    expect(screen.getByText('서재에서 꺼낸 책')).toBeInTheDocument()
  })

  it('바코드를 찍으면 ISBN으로 책을 찾아 담을 수 있다', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ items: [{ id: 'g1', volumeInfo: { title: '창비 테스트 책', authors: ['홍길동'], pageCount: 320 } }] }),
    })))
    const track = { stop: vi.fn() }
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [track] })) },
    })
    const readyState = vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(4)
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)

    renderApp('/add')
    await user.click(screen.getByRole('button', { name: '바코드 찍기' }))

    expect(await screen.findByText(/바코드에서 ISBN 9788936433598/)).toBeInTheDocument()
    expect(screen.getByDisplayValue('9788936433598')).toBeInTheDocument()
    expect(track.stop).toHaveBeenCalled() // 다 읽으면 카메라를 끈다
    await user.click(await screen.findByRole('button', { name: '담기' }, { timeout: 3000 }))
    expect(await screen.findByRole('heading', { name: '창비 테스트 책' })).toBeInTheDocument()
    readyState.mockRestore()
    play.mockRestore()
  })

  it('바코드 찍기를 닫으면 카메라를 끈다', async () => {
    const user = userEvent.setup()
    vi.mocked(createBarcodeReader).mockResolvedValueOnce({ name: 'test', read: async () => null })
    const track = { stop: vi.fn() }
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [track] })) },
    })
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)

    renderApp('/add')
    await user.click(screen.getByRole('button', { name: '바코드 찍기' }))
    expect(await screen.findByText('책 뒷면 바코드를 네모 안에 맞춰 주세요.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '닫기' }))
    expect(track.stop).toHaveBeenCalled()
    expect(screen.queryByRole('group', { name: '바코드 찍기' })).not.toBeInTheDocument()
    play.mockRestore()
  })

  it('카메라 권한을 거절하면 사진으로 찍으라고 안내한다', async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => { throw Object.assign(new Error('denied'), { name: 'NotAllowedError' }) }) },
    })
    renderApp('/add')
    await user.click(screen.getByRole('button', { name: '바코드 찍기' }))
    expect(await screen.findByText(/카메라 권한을 허용해 주세요/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '사진으로 찍기' })).toBeInTheDocument()
  })

  it('ISBN 숫자가 틀리면 다시 확인하라고 알려 준다', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ items: [] }) })))
    renderApp('/add')
    await user.type(screen.getByPlaceholderText(/제목, 저자 또는 ISBN/), '9788936433597')
    expect(screen.getByText(/ISBN 숫자가 맞지 않아요/)).toBeInTheDocument()
  })
})

describe('기록', () => {
  it('기록을 저장하면 기록 탭에서 다시 볼 수 있다', async () => {
    const user = userEvent.setup()
    renderApp('/books/b1')
    await user.type(screen.getByPlaceholderText('밑줄 친 문장'), '내 속에서 솟아 나오려는 것')
    await user.click(screen.getByRole('button', { name: '기록 저장' }))
    expect(screen.getByRole('heading', { name: '이 책의 기록 2개' })).toBeInTheDocument()

    await user.click(within(screen.getByRole('navigation', { name: '아래 탭' })).getByRole('link', { name: '기록' }))
    expect(await screen.findAllByText(/내 속에서 솟아 나오려는 것/)).not.toHaveLength(0)
  })

  it('기록에 사진을 붙여 저장하면 기록 카드에 사진이 보인다', async () => {
    const user = userEvent.setup()
    renderApp('/books/b1')
    const file = new File(['raw'], 'page.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('기록에 붙일 사진'), file)
    expect(await screen.findByAltText('붙인 사진 미리보기')).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText('밑줄 친 문장'), '사진과 함께 남기는 문장')
    await user.click(screen.getByRole('button', { name: '기록 저장' }))
    expect(await screen.findByAltText('기록에 붙인 사진')).toBeInTheDocument()
    const saved = JSON.parse(localStorage.getItem('my-library:records'))
    expect(saved[0]).toMatchObject({ quote: '사진과 함께 남기는 문장', photoId: expect.any(String) })
  })

  it('문장, 생각, 책 제목으로 기록을 찾는다', async () => {
    const user = userEvent.setup()
    renderApp('/records')
    await user.type(screen.getByPlaceholderText('문장, 생각, 책 제목으로 찾기'), '코스모스')
    const grid = document.querySelector('.records-grid')
    expect(within(grid).getByText(/별의 물질/)).toBeInTheDocument()
    expect(within(grid).queryByText(/알에서 나오려고/)).not.toBeInTheDocument()
  })
})

describe('책 상세', () => {
  it('전체 쪽수를 고칠 수 있다 (검색 결과에 쪽수가 없을 때)', async () => {
    const user = userEvent.setup()
    renderApp('/books/b1')
    await user.click(screen.getByRole('button', { name: '전체 쪽수 고치기' }))
    const input = screen.getByLabelText('전체 쪽수')
    await user.clear(input)
    await user.type(input, '300')
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(screen.getByText('100 / 300쪽')).toBeInTheDocument()
  })

  it('책을 빼면 서재에서 사라진다', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('confirm', () => true)
    renderApp('/books/b1')
    await user.click(screen.getByRole('button', { name: '이 책 서재에서 빼기' }))
    await waitFor(() => expect(screen.getByText('전체 5권')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /데미안/ })).not.toBeInTheDocument()
  })
})

describe('계정과 화면 배치', () => {
  it('서버 설정이 없는 버전에서는 이 기기에만 저장된다고 알려 준다', () => {
    renderApp('/account')
    expect(screen.getByText(/로그인 없이 이 기기에만 저장돼요/)).toBeInTheDocument()
  })

  it('휴대폰 화면에서는 아래 탭이 있고 서재 한 줄에 4권씩 꽂힌다', () => {
    renderApp('/')
    expect(screen.getByRole('navigation', { name: '아래 탭' })).toBeInTheDocument()
    const rows = screen.getAllByTestId('shelf-row')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getAllByRole('button')).toHaveLength(4)
  })

  it('PC 화면에서는 위쪽 메뉴와 읽는 중 칸이 보이고 한 줄에 더 많이 꽂힌다', () => {
    pretendDesktop()
    renderApp('/')
    expect(screen.queryByRole('navigation', { name: '아래 탭' })).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: '주요 화면' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '읽는 중' })).toBeInTheDocument()
    const rows = screen.getAllByTestId('shelf-row')
    expect(rows).toHaveLength(1)
    expect(within(rows[0]).getAllByRole('button')).toHaveLength(6)
  })
})
