import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import Header from './components/Header'
import SessionList from './components/SessionList'
import PublishSessionForm from './components/PublishSessionForm'
import RegisterForm from './components/RegisterForm'
import LoginForm from './components/LoginForm'
import MyRegistrations from './components/MyRegistrations'

function App() {
  const [message, setMessage] = useState('Loading...')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    fetch('/api')
      .then(response => {
        if (!response.ok) throw new Error('API error')
        return response.json()
      })
      .then(data => setMessage(data.message))
      .catch(() => setMessage('Connection failed'))
  }, [])

  return (
    <BrowserRouter>
      <Header />

      <nav>
        <Link to="/">Home</Link>
        {' | '}
        <Link to="/register">Create Account</Link>
        {' | '}
        <Link to="/login">Log In</Link>
        {' | '}
        <Link to="/sessions">Study Sessions</Link>
        {' | '}
        <Link to="/my-registrations">My Registrations</Link>
      </nav>

      <main>
        <Routes>
          <Route path="/" element={<p>{message}</p>} />
          <Route path="/register" element={<RegisterForm />} />
          <Route path="/login" element={<LoginForm />} />
          <Route path="/my-registrations" element={<MyRegistrations />} />
          <Route path="/sessions" element={
            <>
              <PublishSessionForm onCreated={() => setRefreshKey(previous => previous + 1)} />
              <SessionList key={refreshKey} />
            </>
          } />
        </Routes>
      </main>
    </BrowserRouter>
  )
}

export default App
