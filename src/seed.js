// Dev-only script: fills the database with test data for Postman.
// Run: node --env-file=.env src/seed.js
import mongoose from 'mongoose'
import Student from './models/student.js'
import StudySession from './models/StudySession.js'
import Registration from './models/Registration.js'

await mongoose.connect(process.env.MONGODB_URI)

// On vide les anciennes données de test pour éviter les doublons
await Registration.deleteMany({})
await StudySession.deleteMany({})
await Student.deleteMany({})

const inDays = (n) => new Date(Date.now() + n * 24 * 3600 * 1000)

const [tutor, alice, bob, carol, stranger, mariem] = await Student.insertMany([
  {
    name: 'Tutor',
    email: 'tutor@test.fr',
    password: 'x',
    year: 4,
    major: 'Data',
    bio: '4th-year Data student, I love explaining maths step by step.',
    subjects: ['Calculus', 'Statistics']
  },
  { name: 'Alice', email: 'alice@test.fr', password: 'x', year: 3, major: 'Data' },
  { name: 'Bob', email: 'bob@test.fr', password: 'x', year: 2, major: 'Finance' },
  { name: 'Carol', email: 'carol@test.fr', password: 'x', year: 2, major: 'Cyber' },
  { name: 'Stranger', email: 'stranger@test.fr', password: 'x', year: 1, major: 'Civil' },
  {
    name: 'Mariem',
    email: 'mariem@test.fr',
    password: 'x',
    year: 5,
    major: 'Physics',
    bio: 'Physics tutor.',
    subjects: ['Physics']
  }
])

const [calculus, statistics, physics] = await StudySession.create([
  // Upcoming, 2/5 seats taken
  {
    tutor: tutor._id,
    subject: 'Calculus',
    topic: 'Derivatives',
    date: inDays(7),
    startTime: '14:00',
    endTime: '16:00',
    capacity: 5,
    meetingDetail: 'Room B204, ESILV'
  },
  // Upcoming and FULL (2/2)
  {
    tutor: tutor._id,
    subject: 'Statistics',
    topic: 'Hypothesis tests',
    date: inDays(3),
    startTime: '10:00',
    endTime: '12:00',
    capacity: 2,
    meetingDetail: 'https://meet.example.com/stats'
  },
  // Upcoming, 1/10 (Stranger): used for the confirmation email demo (STUD-21)
  {
    tutor: mariem._id,
    subject: 'Physics',
    topic: 'Mechanics',
    date: inDays(2),
    startTime: '18:00',
    endTime: '19:30',
    capacity: 10,
    meetingDetail: 'https://meet.example.com/physics'
  },
  // Past: must NOT be listed
  {
    tutor: tutor._id,
    subject: 'Algebra',
    date: inDays(-3),
    startTime: '09:00',
    endTime: '10:00',
    capacity: 5
  },
  // Cancelled: must NOT be listed
  {
    tutor: mariem._id,
    subject: 'Chemistry',
    date: inDays(5),
    startTime: '15:00',
    endTime: '16:00',
    capacity: 5,
    status: 'Cancelled'
  }
])

const [, , , , , physicsRegistration] = await Registration.insertMany([
  { session: calculus._id, student: alice._id, status: 'Confirmed' },
  { session: calculus._id, student: bob._id, status: 'Confirmed' },
  { session: calculus._id, student: carol._id, status: 'CancelledByLearner' },
  { session: statistics._id, student: alice._id, status: 'Confirmed' },
  { session: statistics._id, student: bob._id, status: 'Confirmed' },
  { session: physics._id, student: stranger._id, status: 'Confirmed' }
])

console.table({
  tutorId: String(tutor._id),
  aliceId: String(alice._id),
  strangerId: String(stranger._id),
  mariemId: String(mariem._id),
  sessionId: String(calculus._id), // Calculus (STUD-13 + cancel)
  fullSessionId: String(statistics._id), // Statistics, full
  physicsSessionId: String(physics._id), // Physics
  physicsRegistrationId: String(physicsRegistration._id) // for src/scripts/send-test-email.js
})
await mongoose.disconnect()
