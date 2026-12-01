import { Router } from 'express'

const router = Router()

// Temporary storage for student profiles
const profiles = []
let nextId = 1

// GET - List all student profiles
router.get('/api/profiles', (_req, res) => {
  res.status(200).json(profiles)
})

// GET - View a student's profile
router.get('/api/profiles/:id', (req, res) => {
  const profile = profiles.find(p => p.id === Number(req.params.id))

  if (!profile) {
    return res.status(404).json({ error: 'Profile not found' })
  }

  res.status(200).json(profile)
})

// POST - Create a new student profile
router.post('/api/profiles', (req, res) => {
  const { name, year, major, bio } = req.body || {}

  if (!name || !year || !major || !bio) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  const profile = {
    id: nextId++,
    name,
    year,
    major,
    bio
  }

  profiles.push(profile)

  res.status(201).json(profile)
})

// PUT - Update an existing student profile
router.put('/api/profiles/:id', (req, res) => {
  const id = Number(req.params.id)
  const profile = profiles.find(p => p.id === id)

  if (!profile) {
    return res.status(404).json({ error: 'Profile not found' })
  }

  const { name, year, major, bio } = req.body || {}

  if (!name || !year || !major || !bio) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  profile.name = name
  profile.year = year
  profile.major = major
  profile.bio = bio

  res.status(200).json(profile)
})

// DELETE - Delete a student profile
router.delete('/api/profiles/:id', (req, res) => {
  const index = profiles.findIndex(p => p.id === Number(req.params.id))

  if (index === -1) {
    return res.status(404).json({ error: 'Profile not found' })
  }

  profiles.splice(index, 1)

  res.status(204).send()
})

export default router
