import { describe, expect, it } from 'vitest'
import {
  isValidSessionDate,
  isValidSessionTime,
  validateSessionUpdate
} from '../src/utils/sessionValidation.js'

describe('STUD-12: Session date validation', () => {
  it.each([
    '2027-01-15',
    '2028-02-29',
    '2027-12-31'
  ])('accepts valid date %s', (date) => {
    expect(isValidSessionDate(date)).toBe(true)
  })

  it.each([
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-00-10',
    '2027-04-31',
    '15/01/2027',
    '',
    null,
    20270115
  ])('rejects invalid date %s', (date) => {
    expect(isValidSessionDate(date)).toBe(false)
  })
})

describe('STUD-12: Session time validation', () => {
  it.each([
    '00:00',
    '14:30',
    '23:59'
  ])('accepts valid time %s', (time) => {
    expect(isValidSessionTime(time)).toBe(true)
  })

  it.each([
    '24:00',
    '14:60',
    '9:30',
    '14:30:00',
    '',
    null,
    1430
  ])('rejects invalid time %s', (time) => {
    expect(isValidSessionTime(time)).toBe(false)
  })
})

describe('STUD-12: Session update validation', () => {
  it('accepts a complete valid update', () => {
    const data = {
      subject: 'Mathematics',
      date: '2027-01-15',
      time: '14:00',
      place: 'Room A',
      maxSeats: 5
    }

    expect(validateSessionUpdate(data)).toEqual({
      valid: true,
      data
    })
  })

  it('accepts a partial update', () => {
    expect(validateSessionUpdate({ maxSeats: 10 })).toEqual({
      valid: true,
      data: { maxSeats: 10 }
    })
  })

  it('trims subject and place', () => {
    expect(validateSessionUpdate({
      subject: '  Physics  ',
      place: '  Room B  '
    })).toEqual({
      valid: true,
      data: {
        subject: 'Physics',
        place: 'Room B'
      }
    })
  })

  it.each([
    '',
    '   ',
    null,
    123
  ])('rejects invalid subject %s', (subject) => {
    expect(validateSessionUpdate({ subject })).toEqual({
      valid: false,
      error: 'Invalid subject'
    })
  })

  it('rejects an invalid date', () => {
    expect(validateSessionUpdate({
      date: '2027-02-30'
    })).toEqual({
      valid: false,
      error: 'Invalid date'
    })
  })

  it('rejects an invalid time', () => {
    expect(validateSessionUpdate({
      time: '25:00'
    })).toEqual({
      valid: false,
      error: 'Invalid time'
    })
  })

  it.each([
    '',
    '   ',
    null,
    123
  ])('rejects invalid place %s', (place) => {
    expect(validateSessionUpdate({ place })).toEqual({
      valid: false,
      error: 'Invalid place'
    })
  })

  it.each([
    0,
    -1,
    2.5,
    '5',
    null
  ])('rejects invalid maximum seats %s', (maxSeats) => {
    expect(validateSessionUpdate({ maxSeats })).toEqual({
      valid: false,
      error: 'Invalid maximum seats'
    })
  })

  it('accepts a minimum capacity of one seat', () => {
    expect(validateSessionUpdate({ maxSeats: 1 })).toEqual({
      valid: true,
      data: { maxSeats: 1 }
    })
  })

  it.each([
    {},
    null,
    undefined
  ])('rejects an empty update', (data) => {
    expect(validateSessionUpdate(data)).toEqual({
      valid: false,
      error: 'No valid fields provided'
    })
  })

  it('ignores protected fields', () => {
    expect(validateSessionUpdate({
      subject: 'Physics',
      tutorId: 'another-tutor',
      status: 'Cancelled',
      _id: 'another-session'
    })).toEqual({
      valid: true,
      data: {
        subject: 'Physics'
      }
    })
  })

  it('rejects updates containing only protected fields', () => {
    expect(validateSessionUpdate({
      status: 'Cancelled',
      tutorId: 'another-tutor'
    })).toEqual({
      valid: false,
      error: 'No valid fields provided'
    })
  })
})
