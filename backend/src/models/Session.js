import mongoose from 'mongoose'

// Shared Session model (common data model, collection `sessions`)
const sessionSchema = new mongoose.Schema({
  tutorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subject: { type: String, required: true, trim: true },
  topic: { type: String, trim: true },
  description: { type: String, trim: true, maxlength: 500 },
  // Day as text "YYYY-MM-DD": sorts and compares correctly, no time zone shift
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  academicLevel: { type: String, trim: true },
  // Private until booking (SRS 3.2.7): never returned by the public lists
  place: { type: String, trim: true, default: null },
  onlineLink: { type: String, trim: true, default: null },
  maxSeats: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['Active', 'Cancelled'], default: 'Active' }
}, {
  collection: 'sessions',
  versionKey: false,
  timestamps: true // createdAt, updatedAt
})

// A session needs a place or an online link
sessionSchema.pre('validate', function () {
  if (!this.place && !this.onlineLink) {
    this.invalidate('place', 'A place or an online link is required')
  }
})

// Query helper: sessions that are not cancelled (sessions without status count as Active)
sessionSchema.query.notCancelled = function () {
  return this.where({ status: { $ne: 'Cancelled' } })
}

export default mongoose.models.Session || mongoose.model('Session', sessionSchema)
