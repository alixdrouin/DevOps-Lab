import mongoose from 'mongoose'
import {
  isValidSessionDate,
  isValidSessionTime
} from '../utils/sessionValidation.js'

const studySessionSchema = new mongoose.Schema({
  tutorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject: {
    type: String,
    required: true,
    trim: true
  },
  topic: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500
  },
  date: {
    type: String,
    required: true,
    validate: {
      validator: isValidSessionDate,
      message: 'Invalid session date'
    }
  },
  time: {
    type: String,
    required: true,
    validate: {
      validator: isValidSessionTime,
      message: 'Invalid session time'
    }
  },
  endTime: {
    type: String,
    validate: {
      validator: isValidSessionTime,
      message: 'Invalid session end time'
    }
  },
  academicLevel: {
    type: String,
    trim: true
  },
  place: {
    type: String,
    trim: true,
    default: null
  },
  onlineLink: {
    type: String,
    trim: true,
    default: null
  },
  maxSeats: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: Number.isInteger,
      message: 'Maximum seats must be an integer'
    }
  },
  status: {
    type: String,
    enum: ['Active', 'Cancelled'],
    default: 'Active'
  }
}, {
  collection: 'sessions',
  timestamps: true,
  versionKey: false
})

studySessionSchema.query.active = function () {
  return this.where({ status: 'Active' })
}

studySessionSchema.pre('findOneAndUpdate', function () {
  this.setOptions({ runValidators: true })
})

export default mongoose.model('StudySession', studySessionSchema)
