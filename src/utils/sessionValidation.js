export function isValidSessionDate (date) {
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return false
  }

  const [year, month, day] = date.split('-').map(Number)
  const calendarDate = new Date(Date.UTC(year, month - 1, day))

  return (
    calendarDate.getUTCFullYear() === year &&
    calendarDate.getUTCMonth() === month - 1 &&
    calendarDate.getUTCDate() === day
  )
}

export function isValidSessionTime (time) {
  return (
    typeof time === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  )
}

export function validateSessionUpdate (data) {
  const {
    subject,
    date,
    time,
    place,
    maxSeats
  } = data ?? {}

  const updates = {}

  if (subject !== undefined) {
    if (typeof subject !== 'string' || !subject.trim()) {
      return {
        valid: false,
        error: 'Invalid subject'
      }
    }

    updates.subject = subject.trim()
  }

  if (date !== undefined) {
    if (!isValidSessionDate(date)) {
      return {
        valid: false,
        error: 'Invalid date'
      }
    }

    updates.date = date
  }

  if (time !== undefined) {
    if (!isValidSessionTime(time)) {
      return {
        valid: false,
        error: 'Invalid time'
      }
    }

    updates.time = time
  }

  if (place !== undefined) {
    if (typeof place !== 'string' || !place.trim()) {
      return {
        valid: false,
        error: 'Invalid place'
      }
    }

    updates.place = place.trim()
  }

  if (maxSeats !== undefined) {
    if (!Number.isInteger(maxSeats) || maxSeats < 1) {
      return {
        valid: false,
        error: 'Invalid maximum seats'
      }
    }

    updates.maxSeats = maxSeats
  }

  if (Object.keys(updates).length === 0) {
    return {
      valid: false,
      error: 'No valid fields provided'
    }
  }

  return {
    valid: true,
    data: updates
  }
}
