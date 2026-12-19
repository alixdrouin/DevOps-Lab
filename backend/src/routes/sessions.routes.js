import express from 'express'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  getUpcomingSessions,
  postSession,
  getOneSession,
  editSession,
  removeSession,
  postRegistration,
  getMyRegistrations,
  deleteRegistration,
  getTutor,
  getCancelPage,
  postCancelByToken
} from '../controllers/sessions.controller.js'

const router = express.Router()

// STUD-16 - See upcoming sessions (+ STUD-17 filters: ?subject=Math&date=YYYY-MM-DD)
router.get('/api/sessions', asyncHandler(getUpcomingSessions))

// STUD-11 - Publish a session (login required: the tutor is the logged-in user)
router.post('/api/sessions', requireAuth, asyncHandler(postSession))

// Lab 6 CRUD - One session
router.get('/api/sessions/:id', asyncHandler(getOneSession))

// STUD-12 - Edit a session (tutor only)
router.patch('/api/sessions/:id', requireAuth, asyncHandler(editSession))
router.put('/api/sessions/:id', requireAuth, asyncHandler(editSession))

// STUD-12 - Cancel a session (tutor only); DELETE does the same (the session is kept, status Cancelled)
router.patch('/api/sessions/:id/cancel', requireAuth, asyncHandler(removeSession))
router.delete('/api/sessions/:id', requireAuth, asyncHandler(removeSession))

// STUD-14 - Register for a session
router.post('/api/sessions/:id/register', requireAuth, asyncHandler(postRegistration))

// STUD-15 - Cancel my registration
router.delete('/api/sessions/:id/register', requireAuth, asyncHandler(deleteRegistration))

// STUD-19 - My registered sessions
router.get('/api/my/registrations', requireAuth, asyncHandler(getMyRegistrations))

// STUD-18 - Tutor profile
router.get('/api/tutors/:id', asyncHandler(getTutor))

// STUD-21 - Cancel link from the confirmation email (confirmation page, then POST)
router.get('/api/registrations/cancel/:token', asyncHandler(getCancelPage))
router.post('/api/registrations/cancel/:token', express.urlencoded({ extended: false }), asyncHandler(postCancelByToken))

export default router
