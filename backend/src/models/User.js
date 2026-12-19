import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  year: { type: Number, min: 1, max: 5 },
  major: { type: String, trim: true },
  academicLevel: { type: String, trim: true },
  bio: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },

  // STUD-8: Password reset information
  resetTokenHash: { type: String, select: false },
  resetTokenExpiresAt: { type: Date, select: false }

}, {
  collection: 'users',
  versionKey: false
})

// Query helper for public profile information
userSchema.query.publicProfile = function () {
  return this.select('name year major bio')
}

// Mongoose middleware for profile updates
userSchema.pre('findOneAndUpdate', function () {
  this.setOptions({ runValidators: true })
})

export default mongoose.model('User', userSchema)
