import { getDatabase } from '../config/database.js'
import { HttpError } from '../utils/HttpError.js'
import { toObjectId } from '../utils/objectId.js'

/**
 * STUD-13 "See registered students": only the tutor of the session may see the list.
 */
export async function getRegisteredStudents (sessionId, requesterId) {
  const id = toObjectId(sessionId)
  if (!id) throw new HttpError(400, 'Invalid session id')

  const db = getDatabase()
  const session = await db.collection('sessions').findOne(
    { _id: id },
    { projection: { tutorId: 1, maxSeats: 1 } }
  )
  if (!session) throw new HttpError(404, 'Session not found')

  // Authorization: only the tutor of this session
  if (String(session.tutorId) !== String(requesterId)) {
    throw new HttpError(403, 'Only the tutor of this session can see its registered students')
  }

  // Only seats actually taken (Confirmed) count; cancelled registrations free the seat
  const registrations = await db.collection('registrations')
    .find({ sessionId: id, status: 'Confirmed' })
    .sort({ registeredAt: 1 })
    .toArray()

  const users = await db.collection('users')
    .find(
      { _id: { $in: registrations.map((r) => r.studentId) } },
      { projection: { name: 1, year: 1, major: 1 } } // never email / passwordHash
    )
    .toArray()
  const byId = new Map(users.map((u) => [String(u._id), u]))

  const students = registrations
    .map((r) => byId.get(String(r.studentId)))
    .filter(Boolean)
    .map((u) => ({ id: u._id, name: u.name, year: u.year, major: u.major }))

  return {
    sessionId: id,
    seats: { taken: registrations.length, max: session.maxSeats },
    students
  }
}
