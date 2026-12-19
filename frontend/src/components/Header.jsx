import { NavLink, useNavigate } from 'react-router-dom'
import Logo from './Logo'
import { clearLogin, getUserName } from '../utils/auth'
import { initials } from '../utils/format'
import { api } from '../utils/api'

function Header() {
  const navigate = useNavigate()
  const name = getUserName()

  async function handleLogout() {
    try {
      await api('/api/auth/logout', { method: 'POST', auth: true })
    } catch {
      // Logging out locally is enough if the API call fails
    }
    clearLogin()
    navigate('/')
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Logo to="/sessions" />

        <nav className="nav-links">
          <NavLink to="/sessions">Sessions</NavLink>
          <NavLink to="/publish">Publish</NavLink>
          <NavLink to="/my-registrations">My registrations</NavLink>
        </nav>

        <div className="nav-user">
          <span className="avatar">{initials(name)}</span>
          <span className="nav-name">{name}</span>
          <button className="btn btn-ghost" onClick={handleLogout}>Log out</button>
        </div>
      </div>
    </header>
  )
}

export default Header
