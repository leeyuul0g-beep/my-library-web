import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages 주소(/my-library-web/)에서 열리도록 배포할 때만 base를 바꾼다
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/my-library-web/' : '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    // 테스트에서는 서버 설정을 비워서 로그인 없이(이 기기 저장만) 동작을 확인한다
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
}))
