import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { verifyPassword } from '../utils/password.js'
import { validateLogin } from '../utils/loginValidation.js'

// STUD-7: Log in
export async function login (req, res, next) {
  try {
    const validation = validateLogin(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const { email, password } = validation.data

    // passwordHash is hidden by default in the User model, so we ask for it
    const user = await User.findOne({ email }).select('+passwordHash').lean()

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Wrong email or password' })
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'Authentication is not configured' })
    }

    // The token contains the user's MongoDB id
    const token = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: String(user._id),
      expiresIn: '1h'
    })

    return res.status(200).json({ message: 'Logged in', name: user.name, token })
  } catch (error) {
    next(error)
  }
}

// STUD-7: Log out
export function logout (req, res) {
  return res.status(200).json({ message: 'Logged out' })
}
