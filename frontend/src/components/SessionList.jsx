import { useState } from 'react'
import { Link } from 'react-router-dom'
import SessionCard from './SessionCard'
import useSessions from '../hooks/useSessions'
import { getUserName } from '../utils/auth'

function SessionList() {
  const { sessions, loading, error, reload, removeSession } = useSessions()
  const [search, setSearch] = useState('')
  const firstName = getUserName().split(' ')[0]

  const query = search.trim().toLowerCase()
  const visible = sessions.filter(session =>
    !query ||
    session.subject.toLowerCase().includes(query) ||
    (session.topic || '').toLowerCase().includes(query) ||
    (session.tutor?.name || '').toLowerCase().includes(query)
  )

  return (
    <section>
      <div className="page-head">
        <div>
          <p className="eyebrow">Hi {firstName || 'there'}</p>
          <h1>Upcoming study sessions</h1>
          <p className="muted">Pick a session and book your seat, or offer one in a subject you master.</p>
        </div>
        <Link to="/publish" className="btn btn-primary">+ Publish a session</Link>
      </div>

      <div className="toolbar">
        <input
          className="search"
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search a subject, topic or tutor"
          aria-label="Search sessions"
        />
        <button className="btn btn-outline" onClick={reload}>Refresh</button>
      </div>

      {loading && <p className="muted">Loading sessions...</p>}

      {error && (
        <div className="empty">
          <p className="alert alert-error" role="alert">{error}</p>
          <button className="btn btn-outline" onClick={reload}>Try again</button>
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <div className="empty">
          <h3>No sessions {query ? 'match your search' : 'yet'}</h3>
          <p className="muted">Be the first to share what you know.</p>
          <Link to="/publish" className="btn btn-primary">Publish a session</Link>
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="card-grid">
          {visible.map(session => (
            <SessionCard key={session.id} session={session} onDeleted={removeSession} />
          ))}
        </div>
      )}
    </section>
  )
}

export default SessionList
