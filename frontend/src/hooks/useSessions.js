import { useState, useEffect, useCallback } from 'react'

export default function useSessions() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setRefreshKey(previous => previous + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function loadSessions() {
      try {
        const response = await fetch('/api/sessions/upcoming', {
          signal: controller.signal
        })

        if (!response.ok) {
          throw new Error('Failed to load sessions')
        }

        const data = await response.json()

        if (!controller.signal.aborted) {
          setSessions(
            data.filter(session => session.status !== 'Cancelled')
          )
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadSessions()

    return () => controller.abort()
  }, [refreshKey])

  function removeSession(sessionId) {
    setSessions(previous =>
      previous.filter(session => session._id !== sessionId)
    )
  }

  return { sessions, loading, error, reload, removeSession }
}
