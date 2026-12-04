import { isValidSessionDate } from './sessionValidation.js'

export function validateSessionFilters (query = {}) {
  const { subject, date } = query
  const filters = {}

  // Validate and prepare the subject filter
  if (subject !== undefined) {
    if (typeof subject !== 'string') {
      return {
        valid: false,
        error: 'Invalid subject'
      }
    }

    const trimmedSubject = subject.trim()

    if (trimmedSubject) {
      const escapedSubject = trimmedSubject.replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&'
      )

      filters.subject = new RegExp(
        `^${escapedSubject}$`,
        'i'
      )
    }
  }

  // Validate and prepare the date filter
  if (date !== undefined) {
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      return {
        valid: false,
        error: 'Date must use YYYY-MM-DD format'
      }
    }

    if (!isValidSessionDate(date)) {
      return {
        valid: false,
        error: 'Invalid date'
      }
    }

    filters.date = date
  }

  return {
    valid: true,
    data: filters
  }
}
