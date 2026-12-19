// STUD-22: small date helpers for the reminders (no database here)

// true if the text is a real day written "YYYY-MM-DD"
export function isValidDay (text) {
  return typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(new Date(text))
}

// The next day, e.g. '2026-11-09' -> '2026-11-10' (also works at the end of a month or year)
export function getTomorrow (today) {
  const date = new Date(today)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

// Today's date written "YYYY-MM-DD"
export function getToday () {
  return new Date().toISOString().slice(0, 10)
}
