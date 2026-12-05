import { ObjectId } from 'mongodb'

/**
 * Converts a value to an ObjectId, or returns null if it is not a valid 24-hex id.
 * (ObjectId.isValid alone also accepts any 12-character string.)
 */
export function toObjectId (value) {
  if (value instanceof ObjectId) return value
  if (typeof value === 'string' && /^[a-f\d]{24}$/i.test(value)) return new ObjectId(value)
  return null
}
