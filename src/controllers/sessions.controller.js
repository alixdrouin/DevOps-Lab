import { listUpcomingSessions, parseSessionFilters } from '../services/sessions.service.js'
import { getTutorProfile } from '../services/tutors.service.js'
import {
  cancelRegistration,
  findRegistrationByCancelToken,
  cancelRegistrationByToken,
  registerForSession,
  listMyRegistrations
} from '../services/bookings.service.js'
import {
  publishSession,
  getSession,
  updateSession,
  cancelSession
} from '../services/session-management.service.js'

// GET /api/sessions?subject=&date= - upcoming sessions (STUD-16), optional filters (STUD-17)
export async function getUpcomingSessions (req, res) {
  const sessions = await listUpcomingSessions(parseSessionFilters(req.query))
  res.json({
    message: sessions.length ? 'Sessions retrieved successfully' : 'No sessions match your filters',
    count: sessions.length,
    sessions
  })
}

// POST /api/sessions - STUD-11 publish a session (the tutor is the logged-in user)
export async function postSession (req, res) {
  const session = await publishSession(req.body, req.user.id)
  res.status(201).json({ message: 'Study session published successfully', session })
}

// GET /api/sessions/:id - one session (Lab 6 CRUD)
export async function getOneSession (req, res) {
  res.json(await getSession(req.params.id))
}

// PATCH or PUT /api/sessions/:id - STUD-12 edit a session (tutor only)
export async function editSession (req, res) {
  const session = await updateSession(req.params.id, req.user.id, req.body)
  res.json({ message: 'Session updated successfully', session })
}

// PATCH /api/sessions/:id/cancel or DELETE /api/sessions/:id - STUD-12 cancel a session (tutor only)
export async function removeSession (req, res) {
  res.json(await cancelSession(req.params.id, req.user.id))
}

// POST /api/sessions/:id/register - STUD-14 register for a session
export async function postRegistration (req, res) {
  res.status(201).json(await registerForSession(req.params.id, req.user.id))
}

// GET /api/my/registrations - STUD-19 my registered sessions
export async function getMyRegistrations (req, res) {
  res.json(await listMyRegistrations(req.user.id))
}

// DELETE /api/sessions/:id/register
export async function deleteRegistration (req, res) {
  res.json(await cancelRegistration(req.params.id, req.user.id))
}

// GET /api/tutors/:id
export async function getTutor (req, res) {
  res.json(await getTutorProfile(req.params.id))
}

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
))

// GET /api/registrations/cancel/:token - confirmation page opened from the email
export async function getCancelPage (req, res) {
  const { session: s } = await findRegistrationByCancelToken(req.params.token)
  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cancel registration - StudyMatch</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto;padding:0 16px">
<h1>Cancel your registration?</h1>
<p><strong>${escapeHtml(s.subject)}</strong> on ${escapeHtml(s.date)}, ${escapeHtml([s.time, s.endTime].filter(Boolean).join(' - '))}</p>
<p>Your seat will be given back to other students.</p>
<form method="post" action="/api/registrations/cancel/${escapeHtml(req.params.token)}">
<button type="submit">Yes, cancel my registration</button>
</form>
</body></html>`)
}

// POST /api/registrations/cancel/:token - confirmed cancellation from the email
export async function postCancelByToken (req, res) {
  const result = await cancelRegistrationByToken(req.params.token)
  if (req.accepts(['json', 'html']) === 'html') {
    return res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Registration cancelled</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto;padding:0 16px">
<h1>Registration cancelled</h1><p>Your seat for ${escapeHtml(result.subject)} is now free for other students.</p></body></html>`)
  }
  res.json(result)
}
