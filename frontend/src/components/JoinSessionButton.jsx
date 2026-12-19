import { useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { api } from '../utils/api'

function JoinSessionButton({ sessionId, full = false }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)

  async function handleJoin() {
    setLoading(true)
    setError('')

    try {
      await api(`/api/sessions/${sessionId}/register`, { method: 'POST', auth: true })
      setJoined(true)
    } catch (error) {
      if (error.message.includes('already registered')) setJoined(true)
      else setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (joined) {
    return (
      <div className="card-action">
        <p className="alert alert-success" role="status">
          You are in! <Link to="/my-registrations">See the place</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="card-action">
      <button className="btn btn-primary btn-block" onClick={handleJoin} disabled={loading || full}>
        {full ? 'Session full' : loading ? 'Joining...' : 'Join session'}
      </button>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </div>
  )
}

JoinSessionButton.propTypes = {
  sessionId: PropTypes.string.isRequired,
  full: PropTypes.bool
}

export default JoinSessionButton
