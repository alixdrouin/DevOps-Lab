import User from '../models/User.js'
import Subject from '../models/Subject.js'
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

  // email and passwordHash are not selected
  const tutor = await User.findById(id).select('name year major academicLevel bio').lean()
  if (!tutor) throw new HttpError(404, 'Tutor not found')

  const [subjects, upcomingSessions] = await Promise.all([
    Subject.find().ofUser(id).select('name level').sort({ name: 1 }).lean(),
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
