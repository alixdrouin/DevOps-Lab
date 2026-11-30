import { listUpcomingSessions } from '../services/sessions.service.js'
import { getTutorProfile } from '../services/tutors.service.js'
import {
  registerForSession,
  cancelRegistration,
  listMyRegistrations,
  findRegistrationByCancelToken,
  cancelRegistrationByToken
} from '../services/bookings.service.js'
import { formatDay } from '../utils/sessionTime.js'

// GET /api/sessions - upcoming sessions
export async function getUpcomingSessions (_req, res) {
  const sessions = await listUpcomingSessions()
  res.json({ count: sessions.length, sessions })
}

// POST /api/sessions/:id/register
export async function postRegistration (req, res) {
  const { registration, session, seats, cancelLink, email } = await registerForSession(req.params.id, req.user.id)
  const body = {
    message: 'Registration confirmed',
    registrationId: registration._id,
    sessionId: session._id,
    subject: session.subject,
    seats,
    confirmationEmail: email
  }
  // Handy in dev/Postman to test the cancel link without a real mailbox
  if (process.env.NODE_ENV !== 'production') body.cancelLink = cancelLink
  res.status(201).json(body)
}

// DELETE /api/sessions/:id/register
export async function deleteRegistration (req, res) {
  res.json(await cancelRegistration(req.params.id, req.user.id))
}

// GET /api/me/registrations
export async function getMyRegistrations (req, res) {
  const registrations = await listMyRegistrations(req.user.id)
  res.json({ count: registrations.length, registrations })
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
  const registration = await findRegistrationByCancelToken(req.params.token)
  const s = registration.session
  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cancel registration - StudyMatch</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto;padding:0 16px">
<h1>Cancel your registration?</h1>
<p><strong>${escapeHtml(s.subject)}</strong> on ${escapeHtml(formatDay(s.date))}, ${escapeHtml(s.startTime)} - ${escapeHtml(s.endTime)}</p>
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
