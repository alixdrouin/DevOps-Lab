import { useState, useEffect } from 'react'

function MyRegistrations() {
  const [upcoming, setUpcoming] = useState([])
  const [past, setPast] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadRegistrations() {
      try {
        const token = sessionStorage.getItem('token')

        if (!token) {
          throw new Error('Please log in first.')
        }

        const response = await fetch('/api/my/registrations', {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        if (response.status === 404) {
          throw new Error('Registrations endpoint not available.')
        }

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.error || 'Failed to load registrations')
        }

        setUpcoming(data.upcoming)
        setPast(data.past)
      } catch (error) {
        setError(error.message)
      } finally {
        setLoading(false)
      }
    }

    loadRegistrations()
  }, [])

  if (loading) return <p>Loading registrations...</p>
  if (error) return <p role="alert">{error}</p>

  return (
    <section>
      <h2>My Registrations</h2>

      <h3>Upcoming Sessions</h3>

      {upcoming.length === 0 && <p>No upcoming registrations.</p>}

      {upcoming.map(session => (
        <article className="session-card" key={session._id}>
          <h3>{session.subject}</h3>
          <p>Tutor: {session.tutorName}</p>
          <p>Date: {session.date}</p>
          <p>Time: {session.time}</p>
          <p>Location: {session.place || 'Online'}</p>
        </article>
      ))}

      <h3>Past Sessions</h3>

      {past.length === 0 && <p>No past registrations.</p>}

      {past.map(session => (
        <article className="session-card" key={session._id}>
          <h3>{session.subject}</h3>
          <p>Tutor: {session.tutorName}</p>
          <p>Date: {session.date}</p>
          <p>Time: {session.time}</p>
          <p>Location: {session.place || 'Online'}</p>
        </article>
      ))}
    </section>
  )
}

export default MyRegistrations
