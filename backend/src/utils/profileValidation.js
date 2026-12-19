export function validateProfile (data) {
  const { name, year, major, bio } = data || {}

  const fields = { name, major, bio }

  for (const [field, value] of Object.entries(fields)) {
    if (typeof value !== 'string' || !value.trim()) {
      return {
        valid: false,
        error: `${field} is required and must be a non-empty string`
      }
    }
  }

  if (!Number.isInteger(year) || year < 1 || year > 5) {
    return {
      valid: false,
      error: 'Year must be an integer between 1 and 5'
    }
  }

  return {
    valid: true,
    data: {
      name: name.trim(),
      year,
      major: major.trim(),
      bio: bio.trim()
    }
  }
}
