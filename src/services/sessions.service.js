import mongoose from 'mongoose'
import '../models/student.js'
import StudySession from '../models/StudySession.js'
import Registration from '../models/Registration.js'
import { getSessionStart, startOfToday, formatDay } from '../utils/sessionTime.js'

/**
 * Number of Confirmed registrations per session.
 * @returns {Map<string, number>} sessionId -> seats taken
 */
export async function countConfirmedBySession (sessionIds) {
  if (sessionIds.length === 0) return new Map()
  const rows = await Registration.aggregate([
    { $match: { session: { $in: sessionIds }, status: 'Confirmed' } },
    { $group: { _id: '$session', count: { $sum: 1 } } }
  ])
  return new Map(rows.map((r) => [String(r._id), r.count]))
}

// Public view of a session (no meeting detail: private until booking, SRS 3.2.7)
export function toPublicSession (session, seatsTaken) {
  const remainingSeats = Math.max(session.capacity - seatsTaken, 0)
  return {
    id: session._id,
    subject: session.subject,
    topic: session.topic,
    date: formatDay(session.date),
    startTime: session.startTime,
    endTime: session.endTime,
    startsAt: getSessionStart(session).toISOString(),
    tutor: session.tutor && session.tutor._id
      ? { id: session.tutor._id, name: session.tutor.name }
      : { id: session.tutor, name: null },
    capacity: session.capacity,
    seatsTaken,
    remainingSeats,
    isFull: remainingSeats === 0
  }
}

/**
 * "See upcoming sessions": Active sessions that have not started yet,
 * sorted by start date/time (soonest first).
 * @param {{ tutorId?: string, now?: Date }} options tutorId restricts to one tutor
 */
export async function listUpcomingSessions ({ tutorId, now = new Date() } = {}) {
  const filter = { status: 'Active', date: { $gte: startOfToday(now) } }
  if (tutorId) filter.tutor = new mongoose.Types.ObjectId(String(tutorId))

  const sessions = await StudySession.find(filter)
    .populate({ path: 'tutor', select: 'name' }) // never email/password
    .lean()

  // Today's sessions that already started are past too
  const upcoming = sessions
    .filter((s) => getSessionStart(s) > now)
    .sort((a, b) => getSessionStart(a) - getSessionStart(b))

  const taken = await countConfirmedBySession(upcoming.map((s) => s._id))
  return upcoming.map((s) => toPublicSession(s, taken.get(String(s._id)) || 0))
}
