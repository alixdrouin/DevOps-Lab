import { getDatabase } from '../config/database.js'
import { HttpError } from '../utils/HttpError.js'
import { toObjectId } from '../utils/objectId.js'
import { getSessionStart, todayString, isValidDay } from '../utils/sessionTime.js'

/**
 * Number of Confirmed registrations per session.
 * @returns {Promise<Map<string, number>>} sessionId -> seats taken
 */
export async function countConfirmedBySession (sessionIds) {
  if (sessionIds.length === 0) return new Map()
  const rows = await getDatabase().collection('registrations').aggregate([
    { $match: { sessionId: { $in: sessionIds }, status: 'Confirmed' } },
    { $group: { _id: '$sessionId', count: { $sum: 1 } } }
  ]).toArray()
  return new Map(rows.map((r) => [String(r._id), r.count]))
}

/**
 * Names of users, by id (never email / passwordHash).
 * @returns {Promise<Map<string, string>>} userId -> name
 */
export async function findUserNames (userIds) {
  const ids = [...new Set(userIds.map(String))].map(toObjectId).filter(Boolean)
  if (ids.length === 0) return new Map()
  const users = await getDatabase().collection('users')
    .find({ _id: { $in: ids } }, { projection: { name: 1 } })
    .toArray()
  return new Map(users.map((u) => [String(u._id), u.name]))
}

// Public view of a session (no place / online link: private until booking, SRS 3.2.7)
export function toPublicSession (session, tutorName, seatsTaken) {
  const maxSeats = Number(session.maxSeats) || 0
  const remainingSeats = Math.max(maxSeats - seatsTaken, 0)
  return {
    id: session._id,
    subject: session.subject,
    topic: session.topic,
    description: session.description,
    academicLevel: session.academicLevel,
    date: session.date,
    time: session.time,
    endTime: session.endTime,
    startsAt: getSessionStart(session).toISOString(),
    tutor: { id: session.tutorId ?? null, name: tutorName ?? null },
    maxSeats,
    seatsTaken,
    remainingSeats,
    isFull: remainingSeats === 0
  }
}

/**
 * STUD-17 - Reads the optional ?subject= and ?date= filters.
 * @returns {{ subject?: RegExp, date?: string }}
 */
export function parseSessionFilters ({ subject, date } = {}) {
  const filters = {}

  if (subject !== undefined) {
    if (typeof subject !== 'string') throw new HttpError(400, 'Invalid subject')
    if (subject.trim()) {
      const escaped = subject.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filters.subject = new RegExp(`^${escaped}$`, 'i')
    }
  }

  if (date !== undefined) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new HttpError(400, 'Date must use YYYY-MM-DD format')
    }
    if (!isValidDay(date)) throw new HttpError(400, 'Invalid date')
    filters.date = date
  }

  return filters
}

/**
 * STUD-16 "See upcoming sessions" (+ STUD-17 filters): sessions that are not cancelled
 * and have not started yet, sorted by start date/time (soonest first).
 * @param {{ tutorId?: string, subject?: RegExp, date?: string, now?: Date }} options
 */
export async function listUpcomingSessions ({ tutorId, subject, date, now = new Date() } = {}) {
  const today = todayString(now)
  // Sessions published without a status (STUD-11) count as Active
  const filter = { status: { $ne: 'Cancelled' }, date: { $gte: today } }
  if (date) {
    if (date < today) return []
    filter.date = date
  }
  if (subject) filter.subject = subject
  if (tutorId) filter.tutorId = toObjectId(tutorId)

  const sessions = await getDatabase().collection('sessions').find(filter).toArray()

  // Today's sessions that already started are past too
  const upcoming = sessions
    .filter((s) => getSessionStart(s) > now)
    .sort((a, b) => getSessionStart(a) - getSessionStart(b))

  const [taken, names] = await Promise.all([
    countConfirmedBySession(upcoming.map((s) => s._id)),
    findUserNames(upcoming.map((s) => s.tutorId).filter(Boolean))
  ])
  return upcoming.map((s) => toPublicSession(s, names.get(String(s.tutorId)), taken.get(String(s._id)) || 0))
}
