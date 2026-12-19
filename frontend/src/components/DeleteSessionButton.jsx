import { useState } from 'react'
import PropTypes from 'prop-types'
import { api } from '../utils/api'

function DeleteSessionButton({ sessionId, onDeleted }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (!window.confirm('Cancel this session? Registered students will be notified.')) return

    setLoading(true)
    setError('')

    try {
      await api(`/api/sessions/${sessionId}`, { method: 'DELETE', auth: true })
      onDeleted(sessionId)
    } catch (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <div className="card-action">
      <button className="btn btn-danger btn-block" onClick={handleDelete} disabled={loading}>
        {loading ? 'Cancelling...' : 'Cancel my session'}
      </button>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </div>
  )
}

DeleteSessionButton.propTypes = {
  sessionId: PropTypes.string.isRequired,
  onDeleted: PropTypes.func.isRequired
}

export default DeleteSessionButton
