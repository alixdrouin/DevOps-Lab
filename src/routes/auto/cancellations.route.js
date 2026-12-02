import { Router } from 'express'
import { getDatabase } from '../../config/database.js'
import { getTutorName } from '../../utils/getTutorName.js'

const router = Router()

// STUD-23: GET an alert for each cancelled session
router.get('/api/cancellation-alerts', async (req, res, next) => {
  try {
    const sessions = await getDatabase().collection('sessions')
      .find({ status: 'Cancelled' })
      .toArray()

    const alerts = []
    for (const s of sessions) {
      const tutorName = await getTutorName(s.tutorId)
      alerts.push({
        sessionId: s._id.toString(),
        message: `Alert: the ${s.subject} session on ${s.date} with ${tutorName} is cancelled`
      })
    }
    res.status(200).json(alerts)
  } catch (error) {
    next(error)
  }
})

export default router
