import { Router } from 'express'
import { ObjectId } from 'mongodb'
import { getDatabase } from '../../config/database.js'
import { requireAuth } from '../../middleware/auth.js'

const router = Router()

// Turn a MongoDB document into the JSON we send back (id instead of _id)
function format (subject) {
  return { id: subject._id.toString(), name: subject.name, level: subject.level }
}

// Find one of MY subjects by its id (null if it does not exist or is not mine)
function findMySubject (req) {
  return getDatabase().collection('subjects').findOne({
    _id: new ObjectId(req.params.id),
    userId: new ObjectId(req.user.id)
  })
}

// STUD-10: GET all my strong subjects
router.get('/api/subjects', requireAuth, async (req, res, next) => {
  try {
    const subjects = await getDatabase().collection('subjects')
      .find({ userId: new ObjectId(req.user.id) })
      .toArray()
    res.status(200).json(subjects.map(format))
  } catch (error) {
    next(error)
  }
})

// STUD-10: GET one of my subjects
router.get('/api/subjects/:id', requireAuth, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject id' })
    }
    const subject = await findMySubject(req)
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' })
    }
    res.status(200).json(format(subject))
  } catch (error) {
    next(error)
  }
})

// STUD-10: POST add a subject
router.post('/api/subjects', requireAuth, async (req, res, next) => {
  try {
    const { name, level } = req.body || {}
    if (!name || !level) {
      return res.status(400).json({ error: 'Missing name or level' })
    }
    const newSubject = {
      userId: new ObjectId(req.user.id),
      name,
      level,
      createdAt: new Date()
    }
    const result = await getDatabase().collection('subjects').insertOne(newSubject)
    res.status(201).json(format({ _id: result.insertedId, ...newSubject }))
  } catch (error) {
    next(error)
  }
})

// STUD-10: PUT update one of my subjects
router.put('/api/subjects/:id', requireAuth, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject id' })
    }
    const subject = await findMySubject(req)
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' })
    }
    const updates = {}
    if (req.body?.name) updates.name = req.body.name
    if (req.body?.level) updates.level = req.body.level
    await getDatabase().collection('subjects').updateOne({ _id: subject._id }, { $set: updates })
    res.status(200).json(format({ ...subject, ...updates }))
  } catch (error) {
    next(error)
  }
})

// STUD-10: DELETE remove one of my subjects
router.delete('/api/subjects/:id', requireAuth, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject id' })
    }
    const result = await getDatabase().collection('subjects').deleteOne({
      _id: new ObjectId(req.params.id),
      userId: new ObjectId(req.user.id)
    })
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Subject not found' })
    }
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

export default router
