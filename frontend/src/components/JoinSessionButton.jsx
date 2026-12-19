import { useState } from 'react'
import PropTypes from 'prop-types'

function JoinSessionButton({ sessionId }) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [joined, setJoined] = useState(false)

  async function handleJoin() {
    const token = sessionStorage.getItem('token')

    if (!token) {
      setMessage('Please log in first.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const response = await fetch(
        `/api/sessions/${sessionId}/register`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (response.status === 404) {
        throw new Error('Registration endpoint or session not found')
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed')
      }

      setMessage(data.message)
      setJoined(true)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <button
        onClick={handleJoin}
        disabled={loading || joined}
      >
        {loading ? 'Joining...' : joined ? 'Joined' : 'Join Session'}
      </button>

      {message && <p role="status">{message}</p>}
    </div>
  )
}

JoinSessionButton.propTypes = {
  sessionId: PropTypes.string.isRequired
}

export default JoinSessionButton
