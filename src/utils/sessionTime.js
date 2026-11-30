/**
 * Date helpers for study sessions.
 * A session stores a calendar day (`date`) and a start time "HH:mm" (`startTime`),
 * interpreted in the server's local time zone (Europe/Paris for StudyMatch).
 */

// Full start date/time of a session, e.g. 2026-12-03 + "14:00" -> Date
export function getSessionStart (session) {
  const start = new Date(session.date)
  const [hours, minutes] = String(session.startTime || '00:00').split(':').map(Number)
  start.setHours(hours || 0, minutes || 0, 0, 0)
  return start
}

// true if the session has not started yet
export function isUpcoming (session, now = new Date()) {
  return getSessionStart(session) > now
}

// Midnight today (local time): lower bound for database queries
export function startOfToday (now = new Date()) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d
}

// "YYYY-MM-DD" in local time
export function formatDay (date) {
  const d = new Date(date)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
