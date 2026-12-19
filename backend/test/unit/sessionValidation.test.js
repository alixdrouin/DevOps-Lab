import { describe, it, expect } from 'vitest'
import { validateNewSession, validateSessionUpdate } from '../../src/utils/sessionValidation.js'

const valid = { subject: 'Maths', date: '2099-12-10', time: '14:00', place: 'Room B12', maxSeats: 5 }

describe('validateNewSession (STUD-11, unit)', () => {
  it('accepts a valid session', () => {
    expect(validateNewSession(valid).valid).toBe(true)
  })

  it('accepts an online session without a place', () => {
    expect(validateNewSession({ ...valid, place: undefined, onlineLink: 'https://meet.example.com/x' }).valid).toBe(true)
  })

  it('refuses a missing subject', () => {
    expect(validateNewSession({ ...valid, subject: '  ' }).error).toBe('Missing required fields')
  })

  it('refuses a session without a place or a link', () => {
    expect(validateNewSession({ ...valid, place: '' }).valid).toBe(false)
  })

  it('refuses a date that does not exist', () => {
    expect(validateNewSession({ ...valid, date: '2099-02-31' }).valid).toBe(false)
  })

  it('refuses a wrong time format', () => {
    expect(validateNewSession({ ...valid, time: '25:00' }).valid).toBe(false)
  })

  it('refuses an end time before the start time', () => {
    expect(validateNewSession({ ...valid, endTime: '13:00' }).valid).toBe(false)
  })

  it('refuses a number of seats that is not a positive integer', () => {
    expect(validateNewSession({ ...valid, maxSeats: 0 }).valid).toBe(false)
    expect(validateNewSession({ ...valid, maxSeats: 2.5 }).valid).toBe(false)
  })

  it('ignores unknown fields such as tutorId', () => {
    const result = validateNewSession({ ...valid, tutorId: 'someone-else' })
    expect(result.data).not.toHaveProperty('tutorId')
  })
})

describe('validateSessionUpdate (STUD-12, unit)', () => {
  it('keeps only the fields sent', () => {
    expect(validateSessionUpdate({ subject: ' Physics ' }).data).toEqual({ subject: 'Physics' })
  })

  it('refuses an empty update', () => {
    expect(validateSessionUpdate({}).valid).toBe(false)
  })

  it('refuses an invalid number of seats', () => {
    expect(validateSessionUpdate({ maxSeats: -1 }).valid).toBe(false)
  })
})
