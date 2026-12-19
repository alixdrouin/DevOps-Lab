import crypto from 'node:crypto'
import Session from '../models/Session.js'
import Registration from '../models/Registration.js'
import User from '../models/User.js'
import { HttpError } from '../utils/HttpError.js'
import { toObjectId } from '../utils/objectId.js'
import { getSessionStart } from '../utils/sessionTime.js'
import { sendRegistrationConfirmation } from './email.service.js'

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

export const CANCEL_TOKEN_PATTERN = /^[a-f0-9]{64}$/

function appBaseUrl () {
  return (process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '')
}

export function buildCancelLink (token) {
  return `${appBaseUrl()}/api/registrations/cancel/${token}`
}

async function seatsInfo (session) {
  const taken = await Registration.countDocuments({ sessionId: session._id }).confirmed()
  const max = Number(session.maxSeats) || 0
  return { taken, max, remaining: Math.max(max - taken, 0) }
}

/**
 * STUD-21 - Sends the registration confirmation email.
 * To call right after a registration is created (registration route, STUD-14):
 *
 *   const registration = await Registration.create({ sessionId, studentId })
 *   await notifyRegistrationConfirmed(registration._id)
 *
 * Generates a single-use cancel link (only its hash is stored, in `cancelTokenHash`).
 * An email failure never breaks the registration (SDD 6.3): it is logged and 'failed' is returned.
 * @returns {Promise<{ email: 'sent'|'logged'|'test'|'failed', cancelLink: string }>}
 */
export async function notifyRegistrationConfirmed (registrationId) {
  const id = toObjectId(registrationId)
  if (!id) throw new HttpError(400, 'Invalid registration id')

  const registration = await Registration.findOne({ _id: id }).confirmed().lean()
  const [student, session] = registration
    ? await Promise.all([
      User.findById(registration.studentId).select('name email').lean(),
      Session.findById(registration.sessionId).lean()
    ])
    : []
  if (!registration || !student || !session) throw new HttpError(404, 'Registration not found')

  const tutor = toObjectId(session.tutorId)
    ? await User.findById(session.tutorId).select('name').lean()
    : null

  const cancelToken = crypto.randomBytes(32).toString('hex')
  await Registration.updateOne({ _id: id }, { $set: { cancelTokenHash: hashToken(cancelToken) } })
  const cancelLink = buildCancelLink(cancelToken)

  let email = 'failed'
  try {
    email = await sendRegistrationConfirmation({
      to: student.email,
      studentName: student.name,
      subject: session.subject,
      date: session.date,
      time: session.time,
      endTime: session.endTime,
      place: session.place,
      onlineLink: session.onlineLink,
      tutorName: tutor?.name,
      cancelLink
    })
  } catch (err) {
    console.error('[email] registration confirmation failed:', err.message)
  }

  return { email, cancelLink }
}

// Marks a Confirmed registration as cancelled by the student: the seat is freed
async function cancelConfirmedRegistration (registration) {
  const session = await Session.findById(registration.sessionId).lean()
  if (!session) throw new HttpError(404, 'Session not found')
  if (getSessionStart(session) <= new Date()) {
    throw new HttpError(409, 'This session has already started and can no longer be cancelled')
  }

  // updatedAt (cancellation date) is set by Mongoose timestamps
  await Registration.updateOne(
    { _id: registration._id, status: 'Confirmed' },
    { $set: { status: 'CancelledByLearner' }, $unset: { cancelTokenHash: '' } }
  )

  return {
    message: 'Your registration has been cancelled',
    sessionId: session._id,
    subject: session.subject,
    seats: await seatsInfo(session)
  }
}

// STUD-15 - "Cancel my registration" from the app (DELETE /api/sessions/:id/register)
export async function cancelRegistration (sessionId, studentId) {
  const id = toObjectId(sessionId)
  if (!id) throw new HttpError(400, 'Invalid session id')
  const student = toObjectId(studentId)

  const registration = student && await Registration.findOne({ sessionId: id, studentId: student }).confirmed().lean()
  if (!registration) throw new HttpError(404, 'You have no active registration for this session')
  return cancelConfirmedRegistration(registration)
}

// STUD-21 - Cancel link from the confirmation email (no login needed, the token proves ownership)
export async function findRegistrationByCancelToken (token) {
  if (!CANCEL_TOKEN_PATTERN.test(String(token))) throw new HttpError(404, 'Invalid or expired cancel link')
  const registration = await Registration.findOne({ cancelTokenHash: hashToken(token) }).confirmed().lean()
  const session = registration && await Session.findById(registration.sessionId).lean()
  if (!registration || !session) throw new HttpError(404, 'Invalid or expired cancel link')
  return { registration, session }
}

export async function cancelRegistrationByToken (token) {
  const { registration } = await findRegistrationByCancelToken(token)
  return cancelConfirmedRegistration(registration)
}

// STUD-14 - Register for a session (POST /api/sessions/:id/register)
export async function registerForSession (sessionId, studentId, now = new Date()) {
  const id = toObjectId(sessionId)
  if (!id) throw new HttpError(400, 'Invalid session id')
  const student = toObjectId(studentId)
  if (!student) throw new HttpError(401, 'Invalid user')

  const session = await Session.findById(id).lean()
  if (!session) throw new HttpError(404, 'Session not found')
  if (session.status === 'Cancelled') throw new HttpError(409, 'This session has been cancelled')
  if (getSessionStart(session) <= now) throw new HttpError(409, 'This session has already started')
  if (String(session.tutorId) === String(student)) {
    throw new HttpError(403, 'You cannot register for your own session')
  }

  const already = await Registration.exists({ sessionId: id, studentId: student, status: 'Confirmed' })
  if (already) throw new HttpError(409, 'You are already registered for this session')

  const seats = await seatsInfo(session)
  if (seats.remaining === 0) throw new HttpError(409, 'This session is full')

  let registration
  try {
    registration = await Registration.create({ sessionId: id, studentId: student })
  } catch (err) {
    // Unique index: two requests at the same time for the same student
    if (err.code === 11000) throw new HttpError(409, 'You are already registered for this session')
    throw err
  }

  // STUD-21: confirmation email (a failure never cancels the registration)
  const { email } = await notifyRegistrationConfirmed(registration._id)

  return {
    message: 'You are registered for this session',
    registrationId: registration._id,
    sessionId: id,
    email,
    seats: await seatsInfo(session)
  }
}

// STUD-19 - My registrations (GET /api/my/registrations), split into upcoming and past
export async function listMyRegistrations (studentId, now = new Date()) {
  const student = toObjectId(studentId)
  if (!student) throw new HttpError(401, 'Invalid user')

  const registrations = await Registration
    .find({ studentId: student, status: { $in: ['Confirmed', 'Completed'] } })
    .sort({ registeredAt: -1 })
    .lean()
  const sessions = await Session.find({ _id: { $in: registrations.map((r) => r.sessionId) } }).lean()
  const sessionById = new Map(sessions.map((s) => [String(s._id), s]))
  const tutors = await User.find({ _id: { $in: sessions.map((s) => s.tutorId).filter(Boolean) } }).select('name').lean()
  const tutorNames = new Map(tutors.map((t) => [String(t._id), t.name]))

  const upcoming = []
  const past = []
  for (const r of registrations) {
    const s = sessionById.get(String(r.sessionId))
    if (!s) continue
    // Registered: the student can now see the place and the online link
    const item = {
      _id: String(s._id),
      registrationId: String(r._id),
      status: r.status,
      sessionStatus: s.status,
      subject: s.subject,
      date: s.date,
      time: s.time,
      endTime: s.endTime,
      place: s.place,
      onlineLink: s.onlineLink,
      tutorName: tutorNames.get(String(s.tutorId)) ?? null
    }
    if (r.status === 'Confirmed' && getSessionStart(s) > now) upcoming.push(item)
    else past.push(item)
  }
  upcoming.sort((a, b) => getSessionStart(a) - getSessionStart(b))
  return { upcoming, past }
}
