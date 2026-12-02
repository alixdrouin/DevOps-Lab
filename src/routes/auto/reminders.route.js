import { Router } from 'express'
import { getDatabase } from '../../config/database.js'
import { getTutorName } from '../../utils/getTutorName.js'

const router = Router()

// Returns the date of the next day, e.g. '2026-11-09' -> '2026-11-10'
function getTomorrow (today) {
  const date = new Date(today)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

// STUD-22: GET the reminders to send for tomorrow's active sessions
router.get('/api/reminders', async (req, res, next) => {
  try {
    const today = req.query.today || new Date().toISOString().slice(0, 10)
    if (isNaN(new Date(today))) {
      return res.status(400).json({ error: 'Invalid date' })
    }
    const tomorrow = getTomorrow(today)

    // Active sessions happening tomorrow
    const sessions = await getDatabase().collection('sessions')
      .find({ date: tomorrow, status: 'Active' })
      .toArray()

    const reminders = []
    for (const s of sessions) {
      const tutorName = await getTutorName(s.tutorId)
      reminders.push({
        sessionId: s._id.toString(),
        message: `Reminder: ${s.subject} session tomorrow (${s.date} at ${s.time}) with ${tutorName}`
      })
    }
    res.status(200).json(reminders)
  } catch (error) {
    next(error)
  }
})

export default router
