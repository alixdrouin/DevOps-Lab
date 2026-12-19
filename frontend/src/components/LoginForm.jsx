import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../pages/AuthLayout'
import { api } from '../utils/api'
import { isLoggedIn, saveLogin } from '../utils/auth'

function LoginForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (isLoggedIn()) return <Navigate to="/sessions" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { email, password } })
      saveLogin(data.token, data.name)
      navigate(location.state?.from || '/sessions', { replace: true })
    } catch (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to find or publish study sessions.">
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Email
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@edu.devinci.fr" required />
        </label>

        <label>
          Password
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
        </label>

        {error && <p className="alert alert-error" role="alert">{error}</p>}

        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {loading ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      <p className="auth-switch">No account yet? <Link to="/register">Create one</Link></p>
    </AuthLayout>
  )
}

export default LoginForm
