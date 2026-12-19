import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'

const LEVELS = ['', 'A1', 'A2', 'A3', 'A4', 'A5']

function PublishSessionForm() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    subject: '', topic: '', academicLevel: '', date: '', time: '', endTime: '',
    mode: 'place', place: '', onlineLink: '', maxSeats: 5, description: ''
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update(field) {
    return event => setForm(previous => ({ ...previous, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')

    const body = {
      subject: form.subject,
      date: form.date,
      time: form.time,
      maxSeats: Number(form.maxSeats)
    }
    if (form.topic) body.topic = form.topic
    if (form.academicLevel) body.academicLevel = form.academicLevel
    if (form.endTime) body.endTime = form.endTime
    if (form.description) body.description = form.description
    if (form.mode === 'place') body.place = form.place
    else body.onlineLink = form.onlineLink

    try {
      await api('/api/sessions', { method: 'POST', body, auth: true })
      navigate('/sessions')
    } catch (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <section className="narrow">
      <div className="page-head">
        <div>
          <p className="eyebrow">Share what you know</p>
          <h1>Publish a study session</h1>
          <p className="muted">Students see the subject, date and seats. The place is only shown to those who join.</p>
        </div>
      </div>

      <form className="form panel" onSubmit={handleSubmit}>
        <div className="form-row">
          <label>Subject
            <input value={form.subject} onChange={update('subject')} placeholder="Maths" required />
          </label>
          <label>Level
            <select value={form.academicLevel} onChange={update('academicLevel')}>
              {LEVELS.map(level => <option key={level} value={level}>{level || 'Any level'}</option>)}
            </select>
          </label>
        </div>

        <label>Topic
          <input value={form.topic} onChange={update('topic')} placeholder="Integrals before the exam" />
        </label>

        <div className="form-row three">
          <label>Date
            <input type="date" value={form.date} onChange={update('date')} required />
          </label>
          <label>Start
            <input type="time" value={form.time} onChange={update('time')} required />
          </label>
          <label>End
            <input type="time" value={form.endTime} onChange={update('endTime')} />
          </label>
        </div>

        <fieldset className="segmented">
          <legend>Where?</legend>
          <label className={form.mode === 'place' ? 'active' : ''}>
            <input type="radio" name="mode" value="place" checked={form.mode === 'place'} onChange={update('mode')} />
            In person
          </label>
          <label className={form.mode === 'online' ? 'active' : ''}>
            <input type="radio" name="mode" value="online" checked={form.mode === 'online'} onChange={update('mode')} />
            Online
          </label>
        </fieldset>

        {form.mode === 'place'
          ? (
            <label>Place
              <input value={form.place} onChange={update('place')} placeholder="Pôle Léonard de Vinci, room L101" required />
            </label>
            )
          : (
            <label>Online link
              <input type="url" value={form.onlineLink} onChange={update('onlineLink')} placeholder="https://teams.microsoft.com/..." required />
            </label>
            )}

        <label>Maximum seats
          <input type="number" min="1" value={form.maxSeats} onChange={update('maxSeats')} required />
        </label>

        <label>Description
          <textarea rows="3" maxLength="500" value={form.description} onChange={update('description')} placeholder="What we will cover, what to bring..." />
        </label>

        {error && <p className="alert alert-error" role="alert">{error}</p>}

        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => navigate('/sessions')}>Back</button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Publishing...' : 'Publish session'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default PublishSessionForm
