import express from 'express'

import {
  listProfiles,
  getProfile,
  updateProfile,
  deleteProfile
} from '../../controllers/profile.controller.js'

import { requireAuth } from '../../middleware/auth.js'

const router = express.Router()

router.get('/api/profiles', listProfiles)

router.get('/api/profiles/:id', getProfile)

router.put('/api/profiles/:id', requireAuth, updateProfile)

router.delete('/api/profiles/:id', requireAuth, deleteProfile)

export default router
