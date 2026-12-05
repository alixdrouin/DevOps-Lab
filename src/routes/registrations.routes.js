import express from 'express'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { listSessionRegistrations } from '../controllers/registrations.controller.js'

const router = express.Router()

// STUD-13: GET /api/sessions/:id/registrations (tutor of the session only)
router.get('/:id/registrations', requireAuth, asyncHandler(listSessionRegistrations))

export default router
