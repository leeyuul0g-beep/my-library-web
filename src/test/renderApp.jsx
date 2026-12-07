import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.jsx'
import { AuthProvider } from '../hooks/AuthContext.jsx'
import { LibraryProvider } from '../hooks/LibraryContext.jsx'

export function renderApp(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <LibraryProvider>
          <App />
        </LibraryProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

// PC 화면처럼 보이게 한다 (min-width 조건이 모두 참)
export function pretendDesktop() {
  window.matchMedia = (query) => ({
    matches: query.includes('min-width'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })
}
