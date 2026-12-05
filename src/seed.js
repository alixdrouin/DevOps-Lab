// Dev-only script: fills the database with demo data for Postman (STUD-13, 15, 16, 17, 18, 21).
// Run: node --env-file=.env src/seed.js
// Safe on the shared Atlas database: it only deletes and recreates ITS OWN data
// (users with an @seed.studymatch.fr email, and their sessions, subjects and registrations).
import jwt from 'jsonwebtoken'
import { connectDatabase, getDatabase, closeDatabase } from './config/database.js'
import { hashPassword } from './utils/password.js'
import { todayString } from './utils/sessionTime.js'

const SEED_EMAIL = /@seed\.studymatch\.fr$/
const inDays = (n) => todayString(new Date(Date.now() + n * 24 * 3600 * 1000))

await connectDatabase()
const db = getDatabase()
const users = db.collection('users')
const sessions = db.collection('sessions')
const subjects = db.collection('subjects')
const registrations = db.collection('registrations')

// Remove the previous demo data only
const oldUserIds = (await users.find({ email: SEED_EMAIL }, { projection: { _id: 1 } }).toArray()).map((u) => u._id)
const oldSessionIds = (await sessions.find({ tutorId: { $in: oldUserIds } }, { projection: { _id: 1 } }).toArray()).map((s) => s._id)
await registrations.deleteMany({ $or: [{ sessionId: { $in: oldSessionIds } }, { studentId: { $in: oldUserIds } }] })
await sessions.deleteMany({ _id: { $in: oldSessionIds } })
await subjects.deleteMany({ userId: { $in: oldUserIds } })
await users.deleteMany({ _id: { $in: oldUserIds } })

const now = new Date()
const passwordHash = await hashPassword('Password123!')
const user = (name, year, major, extra = {}) => ({
  name,
  email: `${name.toLowerCase()}@seed.studymatch.fr`,
  passwordHash,
  year,
  major,
  academicLevel: `A${year}`,
  bio: '',
  createdAt: now,
  ...extra
})

const people = [
  user('Tutor', 4, 'Data', { bio: '4th-year Data student, I love explaining maths step by step.' }),
  user('Alice', 3, 'Data'),
  user('Bob', 2, 'Finance'),
  user('Carol', 2, 'Cyber'),
  user('Stranger', 1, 'Civil'),
  user('Mariem', 5, 'Physics', { bio: 'Physics tutor.' })
]
const { insertedIds: u } = await users.insertMany(people)
const [tutor, alice, bob, carol, stranger, mariem] = Object.values(u)

// Strong subjects (STUD-10), shown on the tutor profile (STUD-18)
await subjects.insertMany([
  { userId: tutor, name: 'Calculus', level: 'Advanced', createdAt: now },
  { userId: tutor, name: 'Statistics', level: 'Intermediate', createdAt: now },
  { userId: mariem, name: 'Physics', level: 'Advanced', createdAt: now }
])

const session = (tutorId, subject, topic, date, time, endTime, maxSeats, extra = {}) => ({
  tutorId,
  subject,
  topic,
  description: '',
  date,
  time,
  endTime,
  academicLevel: 'A3',
  place: null,
  onlineLink: null,
  maxSeats,
  status: 'Active',
  createdAt: now,
  updatedAt: now,
  ...extra
})

const { insertedIds: s } = await sessions.insertMany([
  // Upcoming, 2/5 seats taken
  session(tutor, 'Calculus', 'Derivatives', inDays(7), '14:00', '16:00', 5, { place: 'Room B204, ESILV' }),
  // Upcoming and FULL (2/2)
  session(tutor, 'Statistics', 'Hypothesis tests', inDays(3), '10:00', '12:00', 2, { onlineLink: 'https://meet.example.com/stats' }),
  // Upcoming, 1/10 (Stranger): used for the confirmation email demo (STUD-21)
  session(mariem, 'Physics', 'Mechanics', inDays(2), '18:00', '19:30', 10, { onlineLink: 'https://meet.example.com/physics' }),
  // Past: must NOT be listed
  session(tutor, 'Algebra', 'Matrices', inDays(-3), '09:00', '10:00', 5, { place: 'Room A101' }),
  // Cancelled: must NOT be listed
  session(mariem, 'Chemistry', 'Atoms', inDays(5), '15:00', '16:00', 5, { place: 'Room C3', status: 'Cancelled' })
])
const [calculus, statistics, physics] = Object.values(s)

const registration = (sessionId, studentId, status = 'Confirmed') => ({ sessionId, studentId, status, registeredAt: now, updatedAt: now })
const { insertedIds: r } = await registrations.insertMany([
  registration(calculus, alice),
  registration(calculus, bob),
  registration(calculus, carol, 'CancelledByLearner'),
  registration(statistics, alice),
  registration(statistics, bob),
  registration(physics, stranger)
])

// JWT like the ones the login returns (subject = user id), for the routes that need a logged-in user
const token = (id) => process.env.JWT_SECRET
  ? jwt.sign({}, process.env.JWT_SECRET, { algorithm: 'HS256', subject: String(id), expiresIn: '7d' })
  : 'JWT_SECRET missing in .env'

console.table({
  tutorId: String(tutor),
  sessionId: String(calculus), // Calculus (STUD-13 + STUD-15)
  fullSessionId: String(statistics), // Statistics, full
  physicsDate: inDays(2), // STUD-17 date filter
  physicsRegistrationId: String(r[5]) // for src/scripts/send-test-email.js (STUD-21)
})
console.log('\nPostman variables (tokens valid 7 days):')
console.log(`tutorToken    = ${token(tutor)}`)
console.log(`aliceToken    = ${token(alice)}`)
console.log(`strangerToken = ${token(stranger)}`)
await closeDatabase()
