import PropTypes from 'prop-types'
import Logo from '../components/Logo'

// Split screen used by the login and sign-up pages
function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo light />
        <div>
          <h2>Study better, together.</h2>
          <p>Students teaching students: sessions in every subject, booked in one click.</p>
        </div>
        <ul className="auth-points">
          <li>Free sessions led by fellow students</li>
          <li>Reminder the day before each session</li>
          <li>Alert if a session is cancelled</li>
        </ul>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  )
}

AuthLayout.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired
}

export default AuthLayout
