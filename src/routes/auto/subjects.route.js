import { Router } from 'express'
import { requireAuth } from '../../middleware/auth.js'
import {
  listMySubjects,
  getMySubject,
  createSubject,
  updateSubject,
  deleteSubject
} from '../../controllers/subject.controller.js'

const router = Router()

// STUD-10: CRUD of my strong subjects (login required)
router.get('/api/subjects', requireAuth, listMySubjects)
router.get('/api/subjects/:id', requireAuth, getMySubject)
router.post('/api/subjects', requireAuth, createSubject)
router.put('/api/subjects/:id', requireAuth, updateSubject)
router.delete('/api/subjects/:id', requireAuth, deleteSubject)

export default router
