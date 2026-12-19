import { isValidDay } from './sessionTime.js'

// STUD-11 / STUD-12: checks the data of a study session (no database here)

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const isText = (value) => typeof value === 'string' && value.trim() !== ''
const optionalText = (value) => value === undefined || value === null || typeof value === 'string'

// Checks each field that is present; returns an error message or null
function checkFields (data) {
  if (data.subject !== undefined && !isText(data.subject)) return 'Invalid subject'
  if (data.date !== undefined && !isValidDay(data.date)) return 'Invalid date or time format'
  if (data.time !== undefined && !TIME.test(String(data.time))) return 'Invalid date or time format'
  if (data.endTime !== undefined && data.endTime !== null && !TIME.test(String(data.endTime))) return 'Invalid end time'
  if (data.maxSeats !== undefined && (!Number.isInteger(data.maxSeats) || data.maxSeats < 1)) {
    return 'Maximum seats must be a positive integer'
  }
  for (const field of ['topic', 'description', 'academicLevel', 'place', 'onlineLink']) {
    if (!optionalText(data[field])) return `Invalid ${field}`
  }
  if (typeof data.description === 'string' && data.description.length > 500) {
    return 'Description is too long (500 characters max)'
  }
  return null
}

const FIELDS = ['subject', 'topic', 'description', 'date', 'time', 'endTime', 'academicLevel', 'place', 'onlineLink', 'maxSeats']

// Keeps only the known fields, with trimmed text
function pick (data) {
  const result = {}
  for (const field of FIELDS) {
    if (data[field] === undefined) continue
    const value = data[field]
    result[field] = typeof value === 'string' ? (value.trim() || null) : value
  }
  return result
}

// End time must be after the start time (same day)
const endsBeforeStart = (time, endTime) => Boolean(time && endTime && endTime <= time)

// STUD-11: data to publish a new session
export function validateNewSession (data) {
  const body = data ?? {}
  if (!isText(body.subject) || !isText(body.date) || !isText(body.time) || body.maxSeats === undefined || body.maxSeats === null) {
    return { valid: false, error: 'Missing required fields' }
  }
  if (!isText(body.place) && !isText(body.onlineLink)) {
    return { valid: false, error: 'A place or an online link is required' }
  }
  const error = checkFields(body)
  if (error) return { valid: false, error }
  if (endsBeforeStart(body.time, body.endTime)) return { valid: false, error: 'End time must be after the start time' }
  return { valid: true, data: pick(body) }
}

// STUD-12: data to edit a session (only the fields sent are changed)
export function validateSessionUpdate (data) {
  const body = data ?? {}
  const updates = pick(body)
  if (Object.keys(updates).length === 0) return { valid: false, error: 'No valid fields provided' }
  if ('subject' in updates && !updates.subject) return { valid: false, error: 'Invalid subject' }
  const error = checkFields(body)
  if (error) return { valid: false, error }
  return { valid: true, data: updates }
}
