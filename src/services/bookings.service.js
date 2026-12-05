import crypto from 'node:crypto'
import { getDatabase } from '../config/database.js'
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
  const taken = await getDatabase().collection('registrations')
    .countDocuments({ sessionId: session._id, status: 'Confirmed' })
  const max = Number(session.maxSeats) || 0
  return { taken, max, remaining: Math.max(max - taken, 0) }
}

/**
 * STUD-21 - Sends the registration confirmation email.
 * To call right after a registration is created (registration route, STUD-14):
 *
 *   const { insertedId } = await db.collection('registrations').insertOne({ sessionId, studentId, status: 'Confirmed', ... })
 *   await notifyRegistrationConfirmed(insertedId)
 *
 * Generates a single-use cancel link (only its hash is stored, in `cancelTokenHash`).
 * An email failure never breaks the registration (SDD 6.3): it is logged and 'failed' is returned.
 * @returns {Promise<{ email: 'sent'|'logged'|'test'|'failed', cancelLink: string }>}
 */
export async function notifyRegistrationConfirmed (registrationId) {
  const id = toObjectId(registrationId)
  if (!id) throw new HttpError(400, 'Invalid registration id')

  const db = getDatabase()
  const registration = await db.collection('registrations').findOne({ _id: id, status: 'Confirmed' })
  const [student, session] = registration
    ? await Promise.all([
      db.collection('users').findOne({ _id: registration.studentId }, { projection: { name: 1, email: 1 } }),
      db.collection('sessions').findOne({ _id: registration.sessionId })
    ])
    : []
  if (!registration || !student || !session) throw new HttpError(404, 'Registration not found')

  const tutor = toObjectId(session.tutorId)
    ? await db.collection('users').findOne({ _id: toObjectId(session.tutorId) }, { projection: { name: 1 } })
    : null

  const cancelToken = crypto.randomBytes(32).toString('hex')
  await db.collection('registrations').updateOne(
    { _id: id },
    { $set: { cancelTokenHash: hashToken(cancelToken), updatedAt: new Date() } }
  )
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
  const db = getDatabase()
  const session = await db.collection('sessions').findOne({ _id: registration.sessionId })
  if (!session) throw new HttpError(404, 'Session not found')
  if (getSessionStart(session) <= new Date()) {
    throw new HttpError(409, 'This session has already started and can no longer be cancelled')
  }

  await db.collection('registrations').updateOne(
    { _id: registration._id, status: 'Confirmed' },
    { $set: { status: 'CancelledByLearner', updatedAt: new Date() }, $unset: { cancelTokenHash: '' } }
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

  const registration = student && await getDatabase().collection('registrations')
    .findOne({ sessionId: id, studentId: student, status: 'Confirmed' })
  if (!registration) throw new HttpError(404, 'You have no active registration for this session')
  return cancelConfirmedRegistration(registration)
}

// STUD-21 - Cancel link from the confirmation email (no login needed, the token proves ownership)
export async function findRegistrationByCancelToken (token) {
  if (!CANCEL_TOKEN_PATTERN.test(String(token))) throw new HttpError(404, 'Invalid or expired cancel link')
  const db = getDatabase()
  const registration = await db.collection('registrations')
    .findOne({ cancelTokenHash: hashToken(token), status: 'Confirmed' })
  const session = registration && await db.collection('sessions').findOne({ _id: registration.sessionId })
  if (!registration || !session) throw new HttpError(404, 'Invalid or expired cancel link')
  return { registration, session }
}

export async function cancelRegistrationByToken (token) {
  const { registration } = await findRegistrationByCancelToken(token)
  return cancelConfirmedRegistration(registration)
}
