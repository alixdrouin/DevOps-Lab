import mongoose from 'mongoose'

const studySessionSchema = new mongoose.Schema({
  tutor: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  subject: { type: String, required: true },
  topic: { type: String },
  date: { type: Date, required: true },
  startTime: { type: String, required: true }, // "HH:mm"
  endTime: { type: String, required: true },
  academicLevel: { type: String },
  description: { type: String, maxlength: 500 },
  capacity: { type: Number, required: true, min: 1, max: 30 },
  // Place (in-person) or link (online). Private: only shown to booked students (SRS 3.2.7)
  meetingDetail: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['Active', 'Cancelled'], default: 'Active' }
}, { timestamps: true })

export default mongoose.models.StudySession || mongoose.model('StudySession', studySessionSchema)
