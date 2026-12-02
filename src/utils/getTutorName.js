import { getDatabase } from '../config/database.js'

// Find the tutor's name in the "users" collection from the session's tutorId
export async function getTutorName (tutorId) {
  const tutor = await getDatabase().collection('users').findOne({ _id: tutorId })
  return tutor ? tutor.name : 'your tutor'
}
