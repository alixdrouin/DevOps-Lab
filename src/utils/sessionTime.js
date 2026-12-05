/**
 * Date helpers for study sessions (common data model).
 * A session stores its day as text "YYYY-MM-DD" (`date`) and its start time "HH:mm" (`time`),
 * interpreted in the server's local time zone (Europe/Paris for StudyMatch).
 */

const pad = (n) => String(n).padStart(2, '0')

// Full start date/time of a session, e.g. "2026-12-03" + "14:00" -> Date
export function getSessionStart (session) {
  return new Date(`${session.date}T${session.time || '00:00'}:00`)
}

// true if the session has not started yet
export function isUpcoming (session, now = new Date()) {
  return getSessionStart(session) > now
}

// Today as "YYYY-MM-DD" (local time): lower bound for database queries
export function todayString (now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// true if `value` is a real calendar day written "YYYY-MM-DD"
export function isValidDay (value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1, day))
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
}
