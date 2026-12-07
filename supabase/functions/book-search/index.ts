// 카카오 책 검색을 대신 불러 주는 Supabase Edge Function.
// 카카오 REST API 키를 브라우저 코드에 넣지 않고, Supabase 비밀 값(KAKAO_REST_API_KEY)에 숨겨 둔다.
// 호출: GET /functions/v1/book-search?query=데미안  (ISBN이면 &target=isbn)

const KAKAO_URL = 'https://dapi.kakao.com/v3/search/book'
const SITE_ORIGIN = 'https://leeyuul0g-beep.github.io'
// 내 컴퓨터에서 개발할 때(localhost, 127.0.0.1의 아무 포트)도 부를 수 있게 한다
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

function corsHeaders(origin: string | null) {
  const allowed = origin !== null && (origin === SITE_ORIGIN || LOCAL_ORIGIN.test(origin))
  return {
    'Access-Control-Allow-Origin': allowed ? origin : SITE_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    Vary: 'Origin',
  }
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req.headers.get('origin'))
  if (req.method === 'OPTIONS') return new Response('ok', { headers })

  const url = new URL(req.url)
  const query = (url.searchParams.get('query') ?? '').trim().slice(0, 100)
  if (!query) return Response.json({ documents: [] }, { headers })

  const key = Deno.env.get('KAKAO_REST_API_KEY')
  if (!key) return Response.json({ error: 'KAKAO_REST_API_KEY가 없어요' }, { status: 500, headers })

  const params = new URLSearchParams({ query, size: '10' })
  if (url.searchParams.get('target') === 'isbn') params.set('target', 'isbn')

  const res = await fetch(`${KAKAO_URL}?${params}`, { headers: { Authorization: `KakaoAK ${key}` } })
  if (!res.ok) return Response.json({ error: `카카오 응답 ${res.status}` }, { status: 502, headers })

  const data = await res.json()
  // 화면에 필요한 것만 돌려준다
  const documents = (data.documents ?? []).map((d: Record<string, unknown>) => ({
    title: d.title,
    authors: d.authors,
    isbn: d.isbn,
    thumbnail: d.thumbnail,
    publisher: d.publisher,
    url: d.url,
  }))
  return Response.json({ documents }, { headers: { ...headers, 'Cache-Control': 'public, max-age=300' } })
})
