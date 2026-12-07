import { describe, expect, it } from 'vitest'
// jsdom의 Blob은 가짜 IndexedDB에서 복사되지 않아서, 테스트에서는 Node에 들어 있는 Blob을 쓴다
import { Blob } from 'node:buffer'
import { clearPhotos, deletePhoto, getPhoto, putPhoto } from './photoStore.js'

describe('사진 보관함(IndexedDB)', () => {
  it('사진을 넣고, 꺼내고, 지울 수 있다', async () => {
    const blob = new Blob(['photo-bytes'], { type: 'image/jpeg' })
    await putPhoto('p1', blob)
    const saved = await getPhoto('p1')
    expect(saved).not.toBeNull()
    expect(saved.size).toBe(blob.size)
    await deletePhoto('p1')
    expect(await getPhoto('p1')).toBeNull()
  })

  it('로그아웃할 때 사진을 모두 비운다', async () => {
    await putPhoto('a', new Blob(['a']))
    await putPhoto('b', new Blob(['b']))
    await clearPhotos()
    expect(await getPhoto('a')).toBeNull()
    expect(await getPhoto('b')).toBeNull()
  })
})
