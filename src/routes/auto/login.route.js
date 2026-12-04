import { Router } from 'express'
import { login, logout } from '../../controllers/auth.controller.js'

const router = Router()

// STUD-7: Log in
router.post('/api/auth/login', login)

// STUD-7: Log out
router.post('/api/auth/logout', logout)

export default router
