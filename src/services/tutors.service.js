import mongoose from 'mongoose'
import Student from '../models/student.js'
import { listUpcomingSessions } from './sessions.service.js'
import { HttpError } from '../utils/HttpError.js'

/**
 * "View a tutor's profile": public info + upcoming sessions.
 * Email and password are never returned (SRS 3.2.7).
 */
export async function getTutorProfile (tutorId) {
  if (!mongoose.isValidObjectId(tutorId)) {
    throw new HttpError(400, 'Invalid tutor id')
  }

  const tutor = await Student.findById(tutorId).select('name year major bio subjects').lean()
  if (!tutor) {
    throw new HttpError(404, 'Tutor not found')
  }

  const upcomingSessions = await listUpcomingSessions({ tutorId })

  return {
    id: tutor._id,
    name: tutor.name,
    year: tutor.year,
    major: tutor.major,
    bio: tutor.bio || '',
    subjects: tutor.subjects || [],
    upcomingSessions
  }
}
