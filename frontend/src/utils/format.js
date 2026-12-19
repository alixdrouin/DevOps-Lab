const PALETTES = [
  ['#4F46E5', '#818CF8'],
  ['#0EA5E9', '#67E8F9'],
  ['#10B981', '#6EE7B7'],
  ['#F59E0B', '#FCD34D'],
  ['#EC4899', '#F9A8D4'],
  ['#8B5CF6', '#C4B5FD']
]

// Same subject -> same colours, so cards are easy to recognise
export function subjectColors(subject = '') {
  let hash = 0
  for (const char of subject.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) % 997
  return PALETTES[hash % PALETTES.length]
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('') || '?'
}

// "2027-01-20" -> { day: "20", month: "Jan", weekday: "Wed" }
export function dateParts(date) {
  const value = new Date(`${date}T12:00:00`)
  if (Number.isNaN(value.getTime())) return { day: '?', month: '', weekday: '' }
  return {
    day: String(value.getDate()),
    month: value.toLocaleDateString('en-GB', { month: 'short' }),
    weekday: value.toLocaleDateString('en-GB', { weekday: 'short' })
  }
}

export function timeRange(time, endTime) {
  return endTime ? `${time} – ${endTime}` : time
}
