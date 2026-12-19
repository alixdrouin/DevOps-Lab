// STUD-10: check the data of a subject before using the database

function isFilled (value) {
  return typeof value === 'string' && value.trim() !== ''
}

// Creating a subject: name and level are both required
export function validateNewSubject (data) {
  const { name, level } = data ?? {}
  if (!isFilled(name) || !isFilled(level)) {
    return { valid: false, error: 'Missing name or level' }
  }
  return { valid: true, data: { name: name.trim(), level: level.trim() } }
}

// Updating a subject: at least one field, and only valid ones
export function validateSubjectUpdate (data) {
  const { name, level } = data ?? {}
  const updates = {}
  if (name !== undefined) {
    if (!isFilled(name)) return { valid: false, error: 'Invalid name' }
    updates.name = name.trim()
  }
  if (level !== undefined) {
    if (!isFilled(level)) return { valid: false, error: 'Invalid level' }
    updates.level = level.trim()
  }
  if (Object.keys(updates).length === 0) {
    return { valid: false, error: 'Nothing to update' }
  }
  return { valid: true, data: updates }
}
