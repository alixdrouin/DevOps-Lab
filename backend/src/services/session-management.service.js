import Session from '../models/Session.js'
import Registration from '../models/Registration.js'
import { HttpError } from '../utils/HttpError.js'
import { toObjectId } from '../utils/objectId.js'
import { getSessionStart } from '../utils/sessionTime.js'
import { validateNewSession, validateSessionUpdate } from '../utils/sessionValidation.js'
import { findUserNames, toPublicSession } from './sessions.service.js'

// Session sent back to its tutor (includes place and online link)
export function toTutorSession (session) {
  const { _id, ...rest } = session
  return { id: String(_id), ...rest, tutorId: rest.tutorId ? String(rest.tutorId) : null }
}

// Finds a session and checks that the user is its tutor
async function findOwnSession (sessionId, tutorId, action) {
  const id = toObjectId(sessionId)
  if (!id) throw new HttpError(400, 'Invalid session id')
  const session = await Session.findById(id).lean()
  if (!session) throw new HttpError(404, 'Session not found')
  if (String(session.tutorId) !== String(tutorId)) {
    throw new HttpError(403, `Only the tutor can ${action} this session`)
  }
  return session
}

// STUD-11: publish a study session (the tutor is the logged-in user)
export async function publishSession (body, tutorId, now = new Date()) {
  const validation = validateNewSession(body)
  if (!validation.valid) throw new HttpError(400, validation.error)
  if (getSessionStart(validation.data) <= now) {
    throw new HttpError(400, 'Session date and time must be in the future')
  }
  const session = await Session.create({ ...validation.data, tutorId, status: 'Active' })
  return toTutorSession(session.toObject())
}

// Lab 6 CRUD: one session, public view (place and link stay private until booking)
export async function getSession (sessionId) {
  const id = toObjectId(sessionId)
  if (!id) throw new HttpError(400, 'Invalid session id')
  const session = await Session.findById(id).lean()
  if (!session) throw new HttpError(404, 'Session not found')
  const [taken, names] = await Promise.all([
    Registration.countConfirmedBySession([session._id]),
    findUserNames([session.tutorId].filter(Boolean))
  ])
  return {
    ...toPublicSession(session, names.get(String(session.tutorId)), taken.get(String(session._id)) || 0),
    status: session.status
  }
}

// STUD-12: edit a session (tutor only, not cancelled)
export async function updateSession (sessionId, tutorId, body, now = new Date()) {
  const session = await findOwnSession(sessionId, tutorId, 'edit')
  if (session.status === 'Cancelled') throw new HttpError(409, 'Cannot edit a cancelled session')

  const validation = validateSessionUpdate(body)
  if (!validation.valid) throw new HttpError(400, validation.error)
  const updates = validation.data
  const merged = { ...session, ...updates }

  if ((updates.date || updates.time) && getSessionStart(merged) <= now) {
    throw new HttpError(400, 'Session date and time must be in the future')
  }
  if (!merged.place && !merged.onlineLink) throw new HttpError(400, 'A place or an online link is required')
  if (merged.endTime && merged.endTime <= merged.time) throw new HttpError(400, 'End time must be after the start time')

  if (updates.maxSeats !== undefined) {
    const taken = await Registration.countDocuments({ sessionId: session._id }).confirmed()
    if (updates.maxSeats < taken) {
      throw new HttpError(400, 'Maximum seats cannot be lower than registered students')
    }
  }

  const updated = await Session.findByIdAndUpdate(session._id, { $set: updates }, { new: true, runValidators: true }).lean()
  return toTutorSession(updated)
}

// STUD-12: cancel a session (tutor only); its registrations are cancelled by the tutor
export async function cancelSession (sessionId, tutorId) {
  const session = await findOwnSession(sessionId, tutorId, 'cancel')
  if (session.status === 'Cancelled') throw new HttpError(409, 'Session already cancelled')

  await Session.updateOne({ _id: session._id }, { $set: { status: 'Cancelled' } })
  const result = await Registration.updateMany(
    { sessionId: session._id, status: 'Confirmed' },
    { $set: { status: 'CancelledByTutor' } }
  )
  return { message: 'Session cancelled successfully', status: 'Cancelled', cancelledRegistrations: result.modifiedCount }
}
