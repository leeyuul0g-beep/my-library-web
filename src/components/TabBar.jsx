import { NavLink } from 'react-router-dom'

export default function TabBar() {
  return (
    <nav className="tabbar" aria-label="아래 탭">
      <NavLink to="/" end>서재</NavLink>
      <NavLink to="/records">기록</NavLink>
      <NavLink to="/account">계정</NavLink>
    </nav>
  )
}
