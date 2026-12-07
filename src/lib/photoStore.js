// 기록에 붙인 사진을 브라우저의 IndexedDB에 보관한다.
// localStorage는 글자만, 용량도 5MB 정도라서 사진은 따로 둔다.
const DB_NAME = 'my-library'
const STORE = 'photos'

let dbPromise = null

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    }).catch((err) => {
      dbPromise = null
      throw err
    })
  }
  return dbPromise
}

async function run(mode, action) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = action(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req?.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export const putPhoto = (id, blob) => run('readwrite', (store) => store.put(blob, id))
export const getPhoto = async (id) => (await run('readonly', (store) => store.get(id))) ?? null
export const deletePhoto = (id) => run('readwrite', (store) => store.delete(id))
export const clearPhotos = () => run('readwrite', (store) => store.clear())
