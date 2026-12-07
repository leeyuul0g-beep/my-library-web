import { describe, expect, it } from 'vitest'
import { applyRemote, diffById, isNewer } from './merge.js'

const at = (min) => new Date(Date.UTC(2026, 11, 7, 10, min)).toISOString()
const item = (id, min, extra = {}) => ({ id, updatedAt: at(min), deletedAt: null, ...extra })

describe('이 기기와 서버 합치기', () => {
  it('이 기기에만 있는 것은 서버로 올린다', () => {
    const { toPush, fromRemote } = diffById([item('a', 1)], [])
    expect(toPush.map((x) => x.id)).toEqual(['a'])
    expect(fromRemote).toEqual([])
  })

  it('서버에만 있는 것은 이 기기로 받는다', () => {
    const { toPush, fromRemote } = diffById([], [item('b', 1)])
    expect(toPush).toEqual([])
    expect(fromRemote.map((x) => x.id)).toEqual(['b'])
  })

  it('양쪽에 있으면 나중에 고친 쪽이 이긴다', () => {
    const local = [item('a', 5, { title: '이 기기' }), item('b', 1, { title: '이 기기' })]
    const remote = [item('a', 2, { title: '서버' }), item('b', 9, { title: '서버' })]
    const { toPush, fromRemote } = diffById(local, remote)
    expect(toPush.map((x) => x.title)).toEqual(['이 기기'])
    expect(toPush[0].id).toBe('a')
    expect(fromRemote.map((x) => x.id)).toEqual(['b'])
  })

  it('똑같으면 아무것도 주고받지 않는다', () => {
    const { toPush, fromRemote } = diffById([item('a', 3)], [item('a', 3)])
    expect(toPush).toEqual([])
    expect(fromRemote).toEqual([])
  })

  it('다른 기기에서 나중에 지웠으면 지운 것이 이긴다', () => {
    const local = [item('a', 1)]
    const remote = [item('a', 4, { deletedAt: at(4) })]
    const merged = applyRemote(local, diffById(local, remote).fromRemote)
    expect(merged[0].deletedAt).toBe(at(4))
  })

  it('서버 시간 표기(+00:00)와 브라우저 표기(Z)를 같은 시간으로 본다', () => {
    const a = { id: 'a', updatedAt: '2026-12-07T10:00:00.123Z' }
    const b = { id: 'a', updatedAt: '2026-12-07T10:00:00.123+00:00' }
    expect(isNewer(a, b)).toBe(false)
    expect(isNewer(b, a)).toBe(false)
  })

  it('받는 사이에 이 기기에서 더 새로 고쳤으면 이 기기 것을 지킨다', () => {
    const current = [item('a', 8, { title: '방금 고침' })]
    const incoming = [item('a', 6, { title: '서버' })]
    expect(applyRemote(current, incoming)[0].title).toBe('방금 고침')
  })

  it('바뀐 게 없으면 원래 배열을 그대로 돌려준다', () => {
    const current = [item('a', 3)]
    expect(applyRemote(current, [])).toBe(current)
    expect(applyRemote(current, [item('a', 1)])).toBe(current)
  })
})
