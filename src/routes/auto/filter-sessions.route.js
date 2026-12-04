import { Router } from 'express'
import { filterSessions } from '../../controllers/filter-sessions.controller.js'

const router = Router()

router.get('/api/sessions', filterSessions)

export default router
