import { Router } from 'express'
import { registerUser } from '../../controllers/register.controller.js'

const router = Router()

router.post('/api/auth/register', registerUser)

export default router
