import { Router } from 'express'
import { getCancellationAlerts } from '../../controllers/notifications.controller.js'

const router = Router()

// STUD-23: alerts for cancelled sessions
router.get('/api/cancellation-alerts', getCancellationAlerts)

export default router
