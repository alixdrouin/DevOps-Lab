import express from 'express'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  getUpcomingSessions,
  deleteRegistration,
  getTutor,
  getCancelPage,
  postCancelByToken
} from '../controllers/sessions.controller.js'

const router = express.Router()

// STUD-16 - See upcoming sessions (+ STUD-17 filters: ?subject=Math&date=YYYY-MM-DD)
router.get('/api/sessions', asyncHandler(getUpcomingSessions))

// STUD-15 - Cancel my registration
router.delete('/api/sessions/:id/register', requireAuth, asyncHandler(deleteRegistration))

// STUD-18 - Tutor profile
router.get('/api/tutors/:id', asyncHandler(getTutor))

// STUD-21 - Cancel link from the confirmation email (confirmation page, then POST)
router.get('/api/registrations/cancel/:token', asyncHandler(getCancelPage))
router.post('/api/registrations/cancel/:token', express.urlencoded({ extended: false }), asyncHandler(postCancelByToken))

export default router
