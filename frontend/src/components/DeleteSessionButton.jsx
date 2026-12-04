import { useState } from 'react'
import PropTypes from 'prop-types'

function DeleteSessionButton({ sessionId, onDeleted }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    const token = sessionStorage.getItem('token')

    if (!token) {
      setError('Please log in first.')
      return
    }

    if (!window.confirm('Are you sure you want to cancel this session?')) {
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (response.status === 404) {
        throw new Error('Session or DELETE endpoint not found')
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Cancellation failed')
      }

      onDeleted(sessionId)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <button
        className="delete-button"
        onClick={handleDelete}
        disabled={loading}
      >
        {loading ? 'Cancelling...' : 'Cancel Session'}
      </button>

      {error && <p role="alert">{error}</p>}
    </div>
  )
}

DeleteSessionButton.propTypes = {
  sessionId: PropTypes.string.isRequired,
  onDeleted: PropTypes.func.isRequired
}

export default DeleteSessionButton
