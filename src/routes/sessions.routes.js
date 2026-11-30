import express from 'express'
import { requireAuth } from '../middlewares/requireAuth.js' // owned by the auth module
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  getUpcomingSessions,
  postRegistration,
  deleteRegistration,
  getMyRegistrations,
  getTutor,
  getCancelPage,
  postCancelByToken
} from '../controllers/sessions.controller.js'

const router = express.Router()

// See upcoming sessions
router.get('/api/sessions', asyncHandler(getUpcomingSessions))

// Register (sends the confirmation email) / cancel my registration
router.post('/api/sessions/:id/register', requireAuth, asyncHandler(postRegistration))
router.delete('/api/sessions/:id/register', requireAuth, asyncHandler(deleteRegistration))

// "My registrations" page
router.get('/api/me/registrations', requireAuth, asyncHandler(getMyRegistrations))

// Tutor profile
router.get('/api/tutors/:id', asyncHandler(getTutor))

// Cancel link from the confirmation email (confirmation page, then POST)
router.get('/api/registrations/cancel/:token', asyncHandler(getCancelPage))
router.post('/api/registrations/cancel/:token', express.urlencoded({ extended: false }), asyncHandler(postCancelByToken))

export default router
