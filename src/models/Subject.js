import mongoose from 'mongoose'

// STUD-10: a strong subject of a user
const subjectSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  level: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now }
}, {
  collection: 'subjects',
  versionKey: false
})

// Query helper: only the subjects that belong to one user
subjectSchema.query.ofUser = function (userId) {
  return this.where({ userId })
}

export default mongoose.model('Subject', subjectSchema)
