import { Router } from 'express'
import { getReminders } from '../../controllers/notifications.controller.js'

const router = Router()

// STUD-22: reminders for tomorrow's sessions
router.get('/api/reminders', getReminders)

export default router
