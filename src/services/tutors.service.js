import { getDatabase } from '../config/database.js'
import { listUpcomingSessions } from './sessions.service.js'
import { HttpError } from '../utils/HttpError.js'
import { toObjectId } from '../utils/objectId.js'

/**
 * STUD-18 "View a tutor's profile": public info, strong subjects (collection `subjects`)
 * and upcoming sessions. Email and passwordHash are never returned (SRS 3.2.7).
 */
export async function getTutorProfile (tutorId) {
  const id = toObjectId(tutorId)
  if (!id) throw new HttpError(400, 'Invalid tutor id')

  const db = getDatabase()
  const tutor = await db.collection('users').findOne(
    { _id: id },
    { projection: { name: 1, year: 1, major: 1, academicLevel: 1, bio: 1 } }
  )
  if (!tutor) throw new HttpError(404, 'Tutor not found')

  const [subjects, upcomingSessions] = await Promise.all([
    db.collection('subjects')
      .find({ userId: id }, { projection: { name: 1, level: 1 } })
      .sort({ name: 1 })
      .toArray(),
    listUpcomingSessions({ tutorId: id })
  ])

  return {
    id: tutor._id,
    name: tutor.name,
    year: tutor.year,
    major: tutor.major,
    academicLevel: tutor.academicLevel,
    bio: tutor.bio || '',
    subjects: subjects.map((s) => ({ name: s.name, level: s.level })),
    upcomingSessions
  }
}
