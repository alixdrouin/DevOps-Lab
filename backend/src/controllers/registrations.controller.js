import { getRegisteredStudents } from '../services/registrations.service.js'

// GET /api/sessions/:id/registrations - STUD-13 (req.user is set by requireAuth)
export async function listSessionRegistrations (req, res) {
  res.json(await getRegisteredStudents(req.params.id, req.user.id))
}
