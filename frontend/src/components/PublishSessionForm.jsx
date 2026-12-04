import { useState } from 'react'
import PropTypes from 'prop-types'

function PublishSessionForm({ onCreated }) {
  const [subject, setSubject] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [place, setPlace] = useState('')
  const [maxSeats, setMaxSeats] = useState(5)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (sessionStorage.getItem('token') || '')
        },
        body: JSON.stringify({
          subject,
          date,
          time,
          place,
          maxSeats: Number(maxSeats)
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Publication failed')
      }

      setMessage(data.message)
      setSubject('')
      setDate('')
      setTime('')
      setPlace('')
      setMaxSeats(5)
      onCreated()
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section>
      <h2>Publish a Study Session</h2>

      <form onSubmit={handleSubmit}>
        <label>Subject
          <input value={subject} onChange={e => setSubject(e.target.value)} required />
        </label>

        <label>Date
          <input type="date" value={date} onChange={e => setDate(e.target.value)} required />
        </label>

        <label>Time
          <input type="time" value={time} onChange={e => setTime(e.target.value)} required />
        </label>

        <label>Location
          <input value={place} onChange={e => setPlace(e.target.value)} required />
        </label>

        <label>Maximum seats
          <input type="number" min="1" value={maxSeats} onChange={e => setMaxSeats(e.target.value)} required />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? 'Publishing...' : 'Publish Session'}
        </button>
      </form>

      <p role="status">{message}</p>
    </section>
  )
}

PublishSessionForm.propTypes = {
  onCreated: PropTypes.func.isRequired
}

export default PublishSessionForm


