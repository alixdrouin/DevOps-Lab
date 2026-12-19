import mongoose from 'mongoose'

/**
 * Lab 7: one connection to MongoDB (Atlas, or the local test database), through Mongoose.
 * Every model (User, Session, Registration, Subject) uses this connection.
 */
export async function connectDatabase (uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined')
  }
  await mongoose.connect(uri)
  console.log(`[database] Connected to MongoDB: ${mongoose.connection.name}`)
  return mongoose.connection
}

export async function closeDatabase () {
  await mongoose.disconnect()
  console.log('[database] Connection closed')
}
