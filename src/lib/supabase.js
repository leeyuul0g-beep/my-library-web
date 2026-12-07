import { createClient } from '@supabase/supabase-js'

// Supabase 주소와 공개 키(publishable key)는 .env에 둔다.
// 공개 키는 브라우저에 보여도 되는 키이고, 데이터는 DB의 행 수준 보안(RLS)으로 사용자마다 막혀 있다.
const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && publishableKey ? createClient(url, publishableKey) : null
export const cloudEnabled = Boolean(supabase)
export const functionsUrl = url ? `${url}/functions/v1` : null
export const supabasePublishableKey = publishableKey ?? null
