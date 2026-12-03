import { Router } from 'express'
import { ObjectId } from 'mongodb'
import { getDatabase } from '../../config/database.js'
import { requireAuth } from '../../middleware/auth.js'
import { getTutorName } from '../../utils/getTutorName.js'
const router = Router()

// STUD-19: View my registered sessions
router.get('/api/my/registrations', requireAuth, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.user.id)) {
      return res.status(400).json({
        error: 'Invalid student ID'
      })
    }

    const studentId = new ObjectId(req.user.id)
    const db = getDatabase()

    const registrations = await db.collection('registrations')
      .find({ studentId, status: 'Confirmed' })
      .toArray()

    const sessionIds = registrations.map(registration => registration.sessionId)

    const sessions = await db.collection('sessions')
      .find({
        _id: { $in: sessionIds.map(id => new ObjectId(id)) },
        status: { $ne: 'Cancelled' }
      })
      .toArray()

    const now = new Date()

    const upcoming = []
    const past = []

    for (const session of sessions) {
      session.tutorName = await getTutorName(session.tutorId)

      const sessionDateTime = new Date(`${session.date}T${session.time}:00`)

      if (sessionDateTime > now) {
        upcoming.push(session)
      } else {
        past.push(session)
      }
    }

    upcoming.sort((a, b) =>
      new Date(`${a.date}T${a.time}:00`) -
      new Date(`${b.date}T${b.time}:00`)
    )

    past.sort((a, b) =>
      new Date(`${b.date}T${b.time}:00`) -
      new Date(`${a.date}T${a.time}:00`)
    )

    return res.status(200).json({
      upcoming,
      past,
      message: sessions.length === 0
        ? 'You have no registered sessions yet.'
        : null
    })
  } catch (error) {
    next(error)
  }
})

export default router
