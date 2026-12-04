import StudySession from '../models/StudySession.js'
import { validateSessionFilters } from '../utils/sessionFilterValidation.js'

export async function filterSessions (req, res, next) {
  try {
    const validation = validateSessionFilters(req.query)

    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error
      })
    }

    const sessions = await StudySession.find(validation.data)
      .sort({ date: 1, time: 1 })
      .lean()

    return res.status(200).json({
      message: sessions.length
        ? 'Sessions retrieved successfully'
        : 'No sessions match your filters',
      sessions
    })
  } catch (error) {
    next(error)
  }
}
