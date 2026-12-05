import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app.js'
import { connectDatabase } from './config/database.js'

const PORT = process.env.PORT || 3000

async function startServer () {
  try {
    // Mongoose (MVC models, Lab 7) and the native driver (routes not migrated yet) share MONGODB_URI
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('[database] Mongoose connected')
    await connectDatabase()

    app.listen(PORT, () => {
      console.log(`server listening on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('server Startup failed:', error)
    process.exitCode = 1
  }
}

startServer()
