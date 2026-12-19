import User from '../models/User.js'
import { hashPassword } from '../utils/password.js'
import { validateRegistration } from '../utils/registerValidation.js'

export async function registerUser (req, res, next) {
  try {
    const validationError = validateRegistration(req.body)

    if (validationError) {
      return res.status(400).json({
        error: validationError
      })
    }

    const { name, email, password } = req.body
    const normalizedEmail = email.trim().toLowerCase()

    const existingUser = await User.findOne({
      email: normalizedEmail
    })

    if (existingUser) {
      return res.status(409).json({
        error: 'Email already registered'
      })
    }

    const passwordHash = await hashPassword(password)

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash
    })

    return res.status(201).json({
      message: 'Account created successfully',
      userId: user._id.toString(),
      name: user.name,
      email: user.email
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        error: 'Email already registered'
      })
    }
    next(error)
  }
}
