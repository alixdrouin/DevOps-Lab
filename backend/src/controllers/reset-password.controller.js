import { randomBytes, createHash } from 'node:crypto'
import User from '../models/User.js'
import { hashPassword } from '../utils/password.js'
import { sendResetEmail } from '../services/email.service.js'
import {
  validateForgotPassword,
  validateResetPassword
} from '../utils/resetPasswordValidation.js'

const RESET_EXPIRY_MS = 15 * 60 * 1000

// STUD-8: Request a password reset
export async function forgotPassword (req, res, next) {
  try {
    const validation = validateForgotPassword(req.body)

    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error
      })
    }

    const { email } = validation.data

    const user = await User.findOne({ email }).lean()

    const successMessage = {
      message: 'If this email exists, a reset link will be sent.'
    }

    if (!user) {
      return res.status(200).json(successMessage)
    }

    // Generate a secure token
    const token = randomBytes(32).toString('hex')

    const tokenHash = createHash('sha256')
      .update(token)
      .digest('hex')

    const expiresAt = new Date(Date.now() + RESET_EXPIRY_MS)

    // Store only the hashed token in MongoDB
    const result = await User.updateOne(
      { _id: user._id },
      {
        $set: {
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: expiresAt
        }
      }
    )

    if (result.matchedCount === 0) {
      return res.status(200).json(successMessage)
    }

    const frontendUrl =
      process.env.FRONTEND_URL || 'http://localhost:3000'

    const resetLink =
      `${frontendUrl}/reset-password?token=${token}`

    try {
      await sendResetEmail(user.email, resetLink)
    } catch {
      // Remove only the token whose email delivery failed
      await User.updateOne(
        {
          _id: user._id,
          resetTokenHash: tokenHash
        },
        {
          $unset: {
            resetTokenHash: '',
            resetTokenExpiresAt: ''
          }
        }
      )
    }

    return res.status(200).json(successMessage)
  } catch (error) {
    next(error)
  }
}

// STUD-8: Reset the password
export async function resetPassword (req, res, next) {
  try {
    const validation = validateResetPassword(req.body)

    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error
      })
    }

    const { token, newPassword } = validation.data

    const tokenHash = createHash('sha256')
      .update(token)
      .digest('hex')

    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() }
    }).lean()

    if (!user) {
      return res.status(400).json({
        error: 'Invalid or expired reset link'
      })
    }

    // Securely hash the new password
    const passwordHash = await hashPassword(newPassword)

    // Update the password and invalidate the token atomically
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { $gt: new Date() }
      },
      {
        $set: { passwordHash },
        $unset: {
          resetTokenHash: '',
          resetTokenExpiresAt: ''
        }
      },
      { returnDocument: 'after' }
    )

    if (!updatedUser) {
      return res.status(400).json({
        error: 'Invalid or expired reset link'
      })
    }

    return res.status(200).json({
      message: 'Password reset successful'
    })
  } catch (error) {
    next(error)
  }
}
