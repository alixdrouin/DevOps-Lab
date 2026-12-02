import { Router } from 'express'
import { getDatabase } from '../../config/database.js'

const router = Router()

// STUD-17 and Lab 6: List and filter active sessions
router.get('/api/sessions', async (req, res, next) => {
  try {
    const { subject, date } = req.query
    const filters = { status: 'Active' }

    // Filter by subject
    if (subject !== undefined) {
      if (typeof subject !== 'string') {
        return res.status(400).json({
          error: 'Invalid subject'
        })
      }

      if (subject.trim()) {
        const escapedSubject = subject.trim()
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

        filters.subject = new RegExp(`^${escapedSubject}$`, 'i')
      }
    }

    // Filter by date
    if (date !== undefined) {
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
          error: 'Date must use YYYY-MM-DD format'
        })
      }

      const calendarDate = new Date(`${date}T00:00:00.000Z`)

      if (
        Number.isNaN(calendarDate.getTime()) ||
        calendarDate.toISOString().slice(0, 10) !== date
      ) {
        return res.status(400).json({
          error: 'Invalid date'
        })
      }

      filters.date = date
    }

    const db = getDatabase()

    const sessions = await db
      .collection('sessions')
      .find(filters)
      .sort({ date: 1, time: 1 })
      .toArray()

    return res.status(200).json({
      message: sessions.length
        ? 'Sessions retrieved successfully'
        : 'No sessions match your filters',
      sessions
    })
  } catch (error) {
    next(error)
  }
})

export default router
