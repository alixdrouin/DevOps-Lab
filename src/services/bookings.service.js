import crypto from 'node:crypto'
import mongoose from 'mongoose'
import '../models/student.js'
import StudySession from '../models/StudySession.js'
import Registration from '../models/Registration.js'
import { HttpError } from '../utils/HttpError.js'
import { getSessionStart, formatDay } from '../utils/sessionTime.js'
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
  const taken = await Registration.countDocuments({ session: session._id, status: 'Confirmed' })
  return { taken, max: session.capacity, remaining: Math.max(session.capacity - taken, 0) }
}

/**
 * STUD-21 - Sends the registration confirmation email.
 * To call right after a registration is created (registration route, STUD-14):
 *
 *   const registration = await Registration.create({ session, student })
 *   await notifyRegistrationConfirmed(registration._id)
 *
 * Generates a single-use cancel link (only its hash is stored).
 * An email failure never breaks the registration (SDD 6.3): it is logged and 'failed' is returned.
 * @returns {Promise<{ email: 'sent'|'logged'|'test'|'failed', cancelLink: string }>}
 */
export async function notifyRegistrationConfirmed (registrationId) {
  if (!mongoose.isValidObjectId(registrationId)) throw new HttpError(400, 'Invalid registration id')

  const registration = await Registration.findOne({ _id: registrationId, status: 'Confirmed' })
    .populate({ path: 'student', select: 'name email' })
    .populate({ path: 'session', select: 'subject date startTime endTime meetingDetail tutor', populate: { path: 'tutor', select: 'name' } })
    .lean()
  if (!registration || !registration.student || !registration.session) {
    throw new HttpError(404, 'Registration not found')
  }

  const cancelToken = crypto.randomBytes(32).toString('hex')
  await Registration.updateOne({ _id: registration._id }, { $set: { cancelTokenHash: hashToken(cancelToken) } })
  const cancelLink = buildCancelLink(cancelToken)

  const { session, student } = registration
  let email = 'failed'
  try {
    email = await sendRegistrationConfirmation({
      to: student.email,
      studentName: student.name,
      subject: session.subject,
      date: formatDay(session.date),
      startTime: session.startTime,
      endTime: session.endTime,
      meetingDetail: session.meetingDetail,
      tutorName: session.tutor?.name,
      cancelLink
    })
  } catch (err) {
    console.error('[email] registration confirmation failed:', err.message)
  }

  return { email, cancelLink }
}

// Marks a Confirmed registration as cancelled by the student: the seat is freed
async function cancelConfirmedRegistration (registration) {
  const session = await StudySession.findById(registration.session).lean()
  if (!session) throw new HttpError(404, 'Session not found')
  if (getSessionStart(session) <= new Date()) {
    throw new HttpError(409, 'This session has already started and can no longer be cancelled')
  }

  await Registration.updateOne(
    { _id: registration._id, status: 'Confirmed' },
    { $set: { status: 'CancelledByLearner', cancelledAt: new Date() }, $unset: { cancelTokenHash: 1 } }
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
  if (!mongoose.isValidObjectId(sessionId)) throw new HttpError(400, 'Invalid session id')
  const registration = await Registration.findOne({ session: sessionId, student: studentId, status: 'Confirmed' }).lean()
  if (!registration) throw new HttpError(404, 'You have no active registration for this session')
  return cancelConfirmedRegistration(registration)
}

// STUD-21 - Cancel link from the confirmation email (no login needed, the token proves ownership)
export async function findRegistrationByCancelToken (token) {
  if (!CANCEL_TOKEN_PATTERN.test(String(token))) throw new HttpError(404, 'Invalid or expired cancel link')
  const registration = await Registration.findOne({ cancelTokenHash: hashToken(token), status: 'Confirmed' })
    .populate({ path: 'session', select: 'subject date startTime endTime' })
    .lean()
  if (!registration) throw new HttpError(404, 'Invalid or expired cancel link')
  return registration
}

export async function cancelRegistrationByToken (token) {
  const registration = await findRegistrationByCancelToken(token)
  return cancelConfirmedRegistration({ ...registration, session: registration.session._id })
}
