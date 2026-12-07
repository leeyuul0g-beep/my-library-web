// 이 기기의 목록과 서버의 목록을 같은 id끼리 비교해서 합친다.
// 규칙: 나중에 고친 쪽(updatedAt이 더 늦은 쪽)이 이긴다. 지운 것도 deletedAt을 단 채로 남겨서 똑같이 비교한다.

const time = (item) => Date.parse(item?.updatedAt ?? '') || 0

export function isNewer(a, b) {
  return time(a) > time(b)
}

// 어느 쪽에서 어느 쪽으로 보내야 하는지 나눈다
export function diffById(local, remote) {
  const localMap = new Map(local.map((item) => [item.id, item]))
  const remoteMap = new Map(remote.map((item) => [item.id, item]))
  const toPush = [] // 서버에 올릴 것: 이 기기에만 있거나 이 기기 쪽이 더 새것
  const fromRemote = [] // 이 기기에 받을 것: 서버에만 있거나 서버 쪽이 더 새것

  for (const item of local) {
    const other = remoteMap.get(item.id)
    if (!other || isNewer(item, other)) toPush.push(item)
  }
  for (const item of remote) {
    const mine = localMap.get(item.id)
    if (!mine || isNewer(item, mine)) fromRemote.push(item)
  }
  return { toPush, fromRemote }
}

// 받은 것을 이 기기 목록에 반영한다. 바뀐 게 없으면 원래 배열을 그대로 돌려준다(쓸데없는 다시 그리기 방지).
export function applyRemote(current, incoming) {
  if (incoming.length === 0) return current
  const next = [...current]
  const index = new Map(next.map((item, i) => [item.id, i]))
  let changed = false
  for (const item of incoming) {
    const i = index.get(item.id)
    if (i === undefined) {
      next.push(item)
      changed = true
    } else if (isNewer(item, next[i])) {
      next[i] = item
      changed = true
    }
  }
  return changed ? next : current
}
