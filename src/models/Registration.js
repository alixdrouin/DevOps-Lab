import mongoose from 'mongoose'

export const REGISTRATION_STATUSES = ['Confirmed', 'CancelledByLearner', 'CancelledByTutor', 'Completed', 'Disputed']

// Shared Registration model (common data model, collection `registrations`)
const registrationSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: REGISTRATION_STATUSES, default: 'Confirmed' },
  // STUD-21: hash of the single-use cancel link sent by email (never returned)
  cancelTokenHash: { type: String, select: false }
}, {
  collection: 'registrations',
  versionKey: false,
  timestamps: { createdAt: 'registeredAt', updatedAt: 'updatedAt' }
})

// One active (Confirmed) registration per student and session; a cancelled one frees the seat
registrationSchema.index(
  { sessionId: 1, studentId: 1 },
  { unique: true, partialFilterExpression: { status: 'Confirmed' } }
)

// Query helper: seats actually taken
registrationSchema.query.confirmed = function () {
  return this.where({ status: 'Confirmed' })
}

// Number of Confirmed registrations per session -> Map(sessionId, count)
registrationSchema.statics.countConfirmedBySession = async function (sessionIds) {
  if (sessionIds.length === 0) return new Map()
  const rows = await this.aggregate([
    { $match: { sessionId: { $in: sessionIds }, status: 'Confirmed' } },
    { $group: { _id: '$sessionId', count: { $sum: 1 } } }
  ])
  return new Map(rows.map((r) => [String(r._id), r.count]))
}

export default mongoose.models.Registration || mongoose.model('Registration', registrationSchema)
