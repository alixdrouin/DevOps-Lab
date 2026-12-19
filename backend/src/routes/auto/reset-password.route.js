import { Router } from 'express'
import {
  forgotPassword,
  resetPassword
} from '../../controllers/reset-password.controller.js'

const router = Router()

// STUD-8: Request a password reset
router.post('/api/auth/forgot-password', forgotPassword)

// STUD-8: Reset password
router.post('/api/auth/reset-password', resetPassword)

export default router
