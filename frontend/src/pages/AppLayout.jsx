import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Header from '../components/Header'
import { isLoggedIn } from '../utils/auth'

// Wraps every page of the app: redirects to login when nobody is connected
function AppLayout() {
  const location = useLocation()

  if (!isLoggedIn()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
