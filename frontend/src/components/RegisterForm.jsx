import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import AuthLayout from '../pages/AuthLayout'
import { api } from '../utils/api'
import { isLoggedIn, saveLogin } from '../utils/auth'

function RegisterForm() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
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
      await api('/api/auth/register', { method: 'POST', body: { name, email, password } })
      // Log the new user in straight away
      const data = await api('/api/auth/login', { method: 'POST', body: { email, password } })
      saveLogin(data.token, data.name)
      navigate('/sessions', { replace: true })
    } catch (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Join StudyMatch in less than a minute.">
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Full name
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Alix Drouin" required />
        </label>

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
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  )
}

export default RegisterForm
