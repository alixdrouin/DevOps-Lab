import { describe, it, expect } from 'vitest'
import { validateSessionFilters } from '../src/utils/sessionFilterValidation.js'

describe('STUD-17 - Session filter validation', () => {
  it('accepts no filters', () => {
    expect(validateSessionFilters()).toEqual({
      valid: true,
      data: {}
    })
  })

  it('accepts an empty query', () => {
    expect(validateSessionFilters({})).toEqual({
      valid: true,
      data: {}
    })
  })

  it('accepts a valid subject', () => {
    const result = validateSessionFilters({
      subject: 'Math'
    })

    expect(result.valid).toBe(true)
    expect(result.data.subject.test('Math')).toBe(true)
  })

  it('matches subjects regardless of case', () => {
    const result = validateSessionFilters({
      subject: 'Math'
    })

    expect(result.data.subject.test('MATH')).toBe(true)
    expect(result.data.subject.test('math')).toBe(true)
  })

  it('matches the exact subject', () => {
    const result = validateSessionFilters({
      subject: 'Math'
    })

    expect(result.data.subject.test('Mathematics')).toBe(false)
  })

  it('trims subject whitespace', () => {
    const result = validateSessionFilters({
      subject: '  Math  '
    })

    expect(result.data.subject.test('Math')).toBe(true)
  })

  it.each(['', '   '])(
    'ignores empty subjects: "%s"',
    (subject) => {
      expect(validateSessionFilters({ subject })).toEqual({
        valid: true,
        data: {}
      })
    }
  )

  it.each([123, null, ['Math'], { name: 'Math' }])(
    'rejects invalid subject: %j',
    (subject) => {
      expect(validateSessionFilters({ subject })).toEqual({
        valid: false,
        error: 'Invalid subject'
      })
    }
  )

  it('escapes special regex characters', () => {
    const result = validateSessionFilters({
      subject: 'C++'
    })

    expect(result.valid).toBe(true)
    expect(result.data.subject.test('C++')).toBe(true)
    expect(result.data.subject.test('C')).toBe(false)
  })

  it('accepts a valid date', () => {
    expect(validateSessionFilters({
      date: '2026-12-15'
    })).toEqual({
      valid: true,
      data: {
        date: '2026-12-15'
      }
    })
  })

  it('accepts a valid leap-year date', () => {
    expect(validateSessionFilters({
      date: '2028-02-29'
    }).valid).toBe(true)
  })

  it.each([
    '',
    '15-12-2026',
    '2026/12/15',
    '2026-1-5',
    20261215,
    null,
    ['2026-12-15']
  ])('rejects invalid date format: %j', (date) => {
    expect(validateSessionFilters({ date })).toEqual({
      valid: false,
      error: 'Date must use YYYY-MM-DD format'
    })
  })

  it.each([
    '2026-13-45',
    '2026-02-30',
    '2026-02-29',
    '2026-00-15',
    '2026-12-00'
  ])('rejects invalid calendar date: %s', (date) => {
    expect(validateSessionFilters({ date })).toEqual({
      valid: false,
      error: 'Invalid date'
    })
  })

  it('combines subject and date filters', () => {
    const result = validateSessionFilters({
      subject: 'Physics',
      date: '2026-12-15'
    })

    expect(result.valid).toBe(true)
    expect(result.data.subject.test('Physics')).toBe(true)
    expect(result.data.date).toBe('2026-12-15')
  })

  it('ignores unsupported filters', () => {
    expect(validateSessionFilters({
      unknown: 'value'
    })).toEqual({
      valid: true,
      data: {}
    })
  })
})
