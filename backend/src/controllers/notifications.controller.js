import mongoose from 'mongoose'
import Session from '../models/Session.js'
import User from '../models/User.js'
import { isValidDay, getTomorrow, getToday } from '../utils/reminderDate.js'

// Names of the tutors of these sessions -> Map(tutorId, name)
// (old sessions may have a missing or invalid tutorId: they are simply skipped)
async function getTutorNames (sessions) {
  const tutorIds = sessions
    .map((s) => s.tutorId)
    .filter((id) => id && mongoose.isValidObjectId(id))
  const tutors = await User.find({ _id: { $in: tutorIds } }, 'name').lean()
  return new Map(tutors.map((t) => [String(t._id), t.name]))
}

// STUD-22: reminders for tomorrow's active sessions (?today=YYYY-MM-DD to choose the day)
export async function getReminders (req, res, next) {
  try {
    const today = req.query.today ?? getToday()
    if (!isValidDay(today)) {
      return res.status(400).json({ error: 'Invalid date' })
    }
    const tomorrow = getTomorrow(today)

    const sessions = await Session.find({ date: tomorrow }).notCancelled().lean()
    const names = await getTutorNames(sessions)

    const reminders = sessions.map((s) => ({
      sessionId: String(s._id),
      message: `Reminder: ${s.subject} session tomorrow (${s.date} at ${s.time}) with ${names.get(String(s.tutorId)) ?? 'your tutor'}`
    }))
    res.status(200).json(reminders)
  } catch (error) {
    next(error)
  }
}

// STUD-23: an alert for each cancelled session
export async function getCancellationAlerts (req, res, next) {
  try {
    const sessions = await Session.find({ status: 'Cancelled' }).lean()
    const names = await getTutorNames(sessions)

    const alerts = sessions.map((s) => ({
      sessionId: String(s._id),
      message: `Alert: the ${s.subject} session on ${s.date} with ${names.get(String(s.tutorId)) ?? 'your tutor'} is cancelled`
    }))
    res.status(200).json(alerts)
  } catch (error) {
    next(error)
  }
}
