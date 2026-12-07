import { Routes, Route } from 'react-router-dom'
import Header from './components/Header.jsx'
import TabBar from './components/TabBar.jsx'
import ShelfPage from './pages/ShelfPage.jsx'
import AddBookPage from './pages/AddBookPage.jsx'
import BookPage from './pages/BookPage.jsx'
import RecordsPage from './pages/RecordsPage.jsx'
import AccountPage from './pages/AccountPage.jsx'
import { useLibrary } from './hooks/LibraryContext.jsx'
import useMediaQuery, { DESKTOP } from './hooks/useMediaQuery.js'

export default function App() {
  const { mono } = useLibrary()
  // PC 화면에서는 아래 탭 대신 위쪽 메뉴를 쓴다
  const desktop = useMediaQuery(DESKTOP)
  return (
    <div className={['app', mono && 'mono', desktop && 'is-desktop'].filter(Boolean).join(' ')}>
      <Header desktop={desktop} />
      <main className="main">
        <Routes>
          <Route path="/" element={<ShelfPage />} />
          <Route path="/add" element={<AddBookPage />} />
          <Route path="/books/:id" element={<BookPage />} />
          <Route path="/records" element={<RecordsPage />} />
          <Route path="/account" element={<AccountPage />} />
        </Routes>
      </main>
      {!desktop && <TabBar />}
    </div>
  )
}
