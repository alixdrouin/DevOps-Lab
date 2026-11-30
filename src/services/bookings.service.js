import crypto from 'node:crypto'
import mongoose from 'mongoose'
import Student from '../models/student.js'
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

function assertSessionId (sessionId) {
  if (!mongoose.isValidObjectId(sessionId)) {
    throw new HttpError(400, 'Invalid session id')
  }
}

async function seatsInfo (session) {
  const taken = await Registration.countDocuments({ session: session._id, status: 'Confirmed' })
  return { taken, max: session.capacity, remaining: Math.max(session.capacity - taken, 0) }
}

/**
 * Register a student for a session, then send the confirmation email.
 * An email failure never cancels the registration (SDD 6.3).
 */
export async function registerForSession (sessionId, studentId) {
  assertSessionId(sessionId)

  const session = await StudySession.findById(sessionId)
    .populate({ path: 'tutor', select: 'name' })
    .lean()
  if (!session) throw new HttpError(404, 'Session not found')
  if (session.status !== 'Active') throw new HttpError(409, 'This session has been cancelled')
  if (getSessionStart(session) <= new Date()) throw new HttpError(409, 'This session has already started')

  const tutorId = session.tutor?._id ?? session.tutor
  if (String(tutorId) === String(studentId)) {
    throw new HttpError(403, 'You cannot register for your own session')
  }

  const student = await Student.findById(studentId).select('name email').lean()
  if (!student) throw new HttpError(404, 'Student not found')

  const already = await Registration.exists({ session: sessionId, student: studentId, status: 'Confirmed' })
  if (already) throw new HttpError(409, 'You are already registered for this session')

  if ((await seatsInfo(session)).remaining === 0) throw new HttpError(409, 'This session is full')

  const cancelToken = crypto.randomBytes(32).toString('hex')
  let registration
  try {
    registration = await Registration.create({
      session: sessionId,
      student: studentId,
      cancelTokenHash: hashToken(cancelToken)
    })
  } catch (err) {
    // unique index (session, student, Confirmed): double click / retry
    if (err?.code === 11000) throw new HttpError(409, 'You are already registered for this session')
    throw err
  }

  // Two students may have taken the last seat at the same time: keep only one (FR-15)
  const seats = await seatsInfo(session)
  if (seats.taken > session.capacity) {
    await Registration.deleteOne({ _id: registration._id })
    throw new HttpError(409, 'This session is full')
  }

  const cancelLink = buildCancelLink(cancelToken)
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

  return { registration, session, seats, cancelLink, email }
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

// "Cancel my registration" from the app (DELETE /api/sessions/:id/register)
export async function cancelRegistration (sessionId, studentId) {
  assertSessionId(sessionId)
  const registration = await Registration.findOne({ session: sessionId, student: studentId, status: 'Confirmed' }).lean()
  if (!registration) throw new HttpError(404, 'You have no active registration for this session')
  return cancelConfirmedRegistration(registration)
}

// Cancel link from the confirmation email (no login needed, the token proves ownership)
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

/**
 * "My registrations": the student's upcoming Confirmed registrations.
 * Cancelled registrations and past/cancelled sessions are excluded.
 * The meeting detail is shown because the student is booked (FR-14).
 */
export async function listMyRegistrations (studentId) {
  const registrations = await Registration.find({ student: studentId, status: 'Confirmed' })
    .populate({
      path: 'session',
      select: 'subject topic date startTime endTime meetingDetail status tutor capacity',
      populate: { path: 'tutor', select: 'name' }
    })
    .lean()

  const now = new Date()
  return registrations
    .filter((r) => r.session && r.session.status === 'Active' && getSessionStart(r.session) > now)
    .sort((a, b) => getSessionStart(a.session) - getSessionStart(b.session))
    .map((r) => ({
      registrationId: r._id,
      registeredAt: r.registeredAt,
      session: {
        id: r.session._id,
        subject: r.session.subject,
        topic: r.session.topic,
        date: formatDay(r.session.date),
        startTime: r.session.startTime,
        endTime: r.session.endTime,
        meetingDetail: r.session.meetingDetail,
        tutor: { id: r.session.tutor?._id, name: r.session.tutor?.name }
      }
    }))
}
