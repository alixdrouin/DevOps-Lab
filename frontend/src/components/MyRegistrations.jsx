import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../utils/api'
import { dateParts, subjectColors, timeRange } from '../utils/format'

function RegistrationRow({ item, canLeave, onLeave }) {
  const [main] = subjectColors(item.subject)
  const { day, month } = dateParts(item.date)
  const cancelled = item.sessionStatus === 'Cancelled' || item.status.startsWith('Cancelled')

  return (
    <article className={cancelled ? 'reg-row is-cancelled' : 'reg-row'}>
      <div className="reg-date" style={{ background: main }}>
        <strong>{day}</strong>
        <span>{month}</span>
      </div>
      <div className="reg-info">
        <h3>{item.subject}</h3>
        <p className="muted">{timeRange(item.time, item.endTime)} · with {item.tutorName || 'a tutor'}</p>
        <p className="reg-place">
          {item.onlineLink
            ? <a href={item.onlineLink} target="_blank" rel="noreferrer">Join online</a>
            : item.place || 'Place not given'}
        </p>
      </div>
      <div className="reg-side">
        {cancelled
          ? <span className="badge badge-red">Cancelled</span>
          : <span className="badge badge-green">{item.status === 'Confirmed' ? 'Confirmed' : 'Attended'}</span>}
        {canLeave && !cancelled && (
          <button className="btn btn-ghost btn-sm" onClick={() => onLeave(item._id)}>Leave</button>
        )}
      </div>
    </article>
  )
}

function MyRegistrations() {
  const [data, setData] = useState({ upcoming: [], past: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api('/api/my/registrations', { auth: true, signal: controller.signal })
      .then(result => setData({ upcoming: result.upcoming || [], past: result.past || [] }))
      .catch(error => { if (!controller.signal.aborted) setError(error.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  async function handleLeave(sessionId) {
    if (!window.confirm('Leave this session?')) return
    try {
      await api(`/api/sessions/${sessionId}/register`, { method: 'DELETE', auth: true })
      setData(previous => ({
        ...previous,
        upcoming: previous.upcoming.map(item =>
          item._id === sessionId ? { ...item, status: 'CancelledByLearner' } : item
        )
      }))
    } catch (error) {
      setError(error.message)
    }
  }

  return (
    <section className="narrow">
      <div className="page-head">
        <div>
          <p className="eyebrow">Your agenda</p>
          <h1>My registrations</h1>
          <p className="muted">Sessions you joined. The place is visible here once you are registered.</p>
        </div>
      </div>

      {loading && <p className="muted">Loading registrations...</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {!loading && (
        <>
          <h2 className="section-title">Upcoming <span className="count">{data.upcoming.length}</span></h2>
          {data.upcoming.length === 0
            ? (
              <div className="empty">
                <p className="muted">No upcoming sessions yet.</p>
                <Link to="/sessions" className="btn btn-primary">Browse sessions</Link>
              </div>
              )
            : data.upcoming.map(item => (
              <RegistrationRow key={item.registrationId || item._id} item={item} canLeave onLeave={handleLeave} />
            ))}

          <h2 className="section-title">Past <span className="count">{data.past.length}</span></h2>
          {data.past.length === 0
            ? <p className="muted">No past sessions.</p>
            : data.past.map(item => (
              <RegistrationRow key={item.registrationId || item._id} item={item} canLeave={false} onLeave={handleLeave} />
            ))}
        </>
      )}
    </section>
  )
}

export default MyRegistrations
