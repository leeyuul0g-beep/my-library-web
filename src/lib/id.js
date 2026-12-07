// 겹치지 않는 id를 만든다 (https가 아닌 곳에서는 randomUUID가 없어서 대신 만든다)
export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
