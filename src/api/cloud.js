// Supabase에 책·기록·사진을 저장하고 가져오는 함수들
import { supabase } from '../lib/supabase.js'
import { getPhoto, putPhoto } from '../lib/photoStore.js'

const PHOTO_BUCKET = 'photos'
const iso = (value) => (value ? new Date(value).toISOString() : null)

// 앱에서 쓰는 모양(camelCase) ↔ DB 컬럼(snake_case)
export const bookToRow = (b, userId) => ({
  user_id: userId,
  id: b.id,
  title: b.title,
  author: b.author ?? '',
  pages: b.pages ?? null,
  current_page: b.currentPage ?? 0,
  color: b.color ?? null,
  cover_url: b.coverUrl ?? null,
  isbn: b.isbn ?? null,
  added_at: b.addedAt ?? null,
  updated_at: b.updatedAt,
  deleted_at: b.deletedAt ?? null,
})

export const rowToBook = (r) => ({
  id: r.id,
  title: r.title,
  author: r.author ?? '',
  pages: r.pages,
  currentPage: r.current_page ?? 0,
  color: r.color ?? 'cream',
  coverUrl: r.cover_url ?? null,
  isbn: r.isbn ?? null,
  addedAt: iso(r.added_at),
  updatedAt: iso(r.updated_at),
  deletedAt: iso(r.deleted_at),
})

export const recordToRow = (r, userId) => ({
  user_id: userId,
  id: r.id,
  book_id: r.bookId,
  quote: r.quote,
  note: r.note ?? '',
  page: r.page ?? null,
  photo_id: r.photoId ?? null,
  created_at: r.createdAt ?? null,
  updated_at: r.updatedAt,
  deleted_at: r.deletedAt ?? null,
})

export const rowToRecord = (r) => ({
  id: r.id,
  bookId: r.book_id,
  quote: r.quote,
  note: r.note ?? '',
  page: r.page,
  photoId: r.photo_id ?? null,
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
  deletedAt: iso(r.deleted_at),
})

// 내 행만 돌아온다 (DB의 RLS 규칙: user_id = 로그인한 사람)
export async function fetchLibrary() {
  const [books, records] = await Promise.all([
    supabase.from('books').select('*'),
    supabase.from('records').select('*'),
  ])
  if (books.error) throw books.error
  if (records.error) throw records.error
  return { books: books.data.map(rowToBook), records: records.data.map(rowToRecord) }
}

export async function pushBooks(books, userId) {
  if (books.length === 0) return
  const { error } = await supabase
    .from('books')
    .upsert(books.map((b) => bookToRow(b, userId)), { onConflict: 'user_id,id' })
  if (error) throw error
}

export async function pushRecords(records, userId) {
  if (records.length === 0) return
  const { error } = await supabase
    .from('records')
    .upsert(records.map((r) => recordToRow(r, userId)), { onConflict: 'user_id,id' })
  if (error) throw error
}

const photoPath = (userId, photoId) => `${userId}/${photoId}.jpg`

// 이 기기에 있는 사진만 올린다 (다른 기기에서 받은 기록의 사진은 이미 서버에 있다)
export async function uploadPhoto(userId, photoId) {
  const blob = await getPhoto(photoId)
  if (!blob) return false
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(photoPath(userId, photoId), blob, { contentType: 'image/jpeg', upsert: true })
  if (error) throw error
  return true
}

export async function downloadPhoto(userId, photoId) {
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).download(photoPath(userId, photoId))
  if (error) throw error
  await putPhoto(photoId, data)
  return data
}

export async function removeRemotePhoto(userId, photoId) {
  await supabase.storage.from(PHOTO_BUCKET).remove([photoPath(userId, photoId)])
}
