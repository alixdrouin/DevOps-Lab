import { describe, it, expect } from 'vitest'
import { isValidDay, getTomorrow } from '../src/utils/reminderDate.js'

describe('getTomorrow (STUD-22, unit)', () => {
  it('returns the next day', () => {
    expect(getTomorrow('2026-11-09')).toBe('2026-11-10')
  })

  it('goes to the next month', () => {
    expect(getTomorrow('2026-11-30')).toBe('2026-12-01')
  })

  it('goes to the next year', () => {
    expect(getTomorrow('2026-12-31')).toBe('2027-01-01')
  })
})

describe('isValidDay (STUD-22, unit)', () => {
  it('accepts a day written YYYY-MM-DD', () => {
    expect(isValidDay('2026-12-19')).toBe(true)
  })

  it('refuses random text', () => {
    expect(isValidDay('hello')).toBe(false)
  })

  it('refuses another date format', () => {
    expect(isValidDay('19/12/2026')).toBe(false)
  })
})
