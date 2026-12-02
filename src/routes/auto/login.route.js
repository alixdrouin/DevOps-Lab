import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { getDatabase } from '../../config/database.js'
import { verifyPassword } from '../../utils/password.js'

const router = Router()

// STUD-7: Log in (looks for the account in MongoDB, like the register route)
router.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {}

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' })
    }

    // Find the account in the same "users" collection as the register route
    const user = await getDatabase().collection('users').findOne({
      email: email.trim().toLowerCase()
    })

    // Compare the password with the hashed one stored in the database
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Wrong email or password' })
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'Authentication is not configured' })
    }

    // Generate a JWT containing the authenticated user's ID
    const token = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: String(user._id),
      expiresIn: '1h'
    })

    return res.status(200).json({ message: 'Logged in', name: user.name, token })
  } catch (error) {
    next(error)
  }
})

// STUD-7: Log out
router.post('/api/auth/logout', (req, res) => {
  return res.status(200).json({ message: 'Logged out' })
})

export default router
