import SessionCard from './SessionCard'
import useSessions from '../hooks/useSessions'

function SessionList() {
  const {
    sessions,
    loading,
    error,
    reload,
    removeSession
  } = useSessions()

  if (loading) return <p>Loading sessions...</p>

  if (error) {
    return (
      <section>
        <p role="alert">{error}</p>
        <button onClick={reload}>Try Again</button>
      </section>
    )
  }

  return (
    <section>
      <h2>Upcoming Study Sessions</h2>

      <button onClick={reload}>Refresh Sessions</button>

      {sessions.length === 0 ? (
        <p>No upcoming sessions available.</p>
      ) : (
        sessions.map(session => (
          <SessionCard
            key={session._id}
            session={session}
            onDeleted={removeSession}
          />
        ))
      )}
    </section>
  )
}

export default SessionList
