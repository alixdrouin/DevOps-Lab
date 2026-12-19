import mongoose from 'mongoose'
import Subject from '../models/Subject.js'
import { validateNewSubject, validateSubjectUpdate } from '../utils/subjectValidation.js'

// Turn a subject into the JSON we send back (id instead of _id)
function format (subject) {
  return { id: subject._id.toString(), name: subject.name, level: subject.level }
}

// STUD-10: list my subjects
export async function listMySubjects (req, res, next) {
  try {
    const subjects = await Subject.find().ofUser(req.user.id).lean()
    res.status(200).json(subjects.map(format))
  } catch (error) {
    next(error)
  }
}

// STUD-10: get one of my subjects
export async function getMySubject (req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject id' })
    }
    const subject = await Subject.findOne({ _id: req.params.id }).ofUser(req.user.id).lean()
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' })
    }
    res.status(200).json(format(subject))
  } catch (error) {
    next(error)
  }
}

// STUD-10: add a subject
export async function createSubject (req, res, next) {
  try {
    const validation = validateNewSubject(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const subject = await Subject.create({ ...validation.data, userId: req.user.id })
    res.status(201).json(format(subject))
  } catch (error) {
    next(error)
  }
}

// STUD-10: update one of my subjects
export async function updateSubject (req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject id' })
    }
    const validation = validateSubjectUpdate(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const subject = await Subject.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: validation.data },
      { new: true, runValidators: true }
    ).lean()
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' })
    }
    res.status(200).json(format(subject))
  } catch (error) {
    next(error)
  }
}

// STUD-10: delete one of my subjects
export async function deleteSubject (req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject id' })
    }
    const result = await Subject.deleteOne({ _id: req.params.id, userId: req.user.id })
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Subject not found' })
    }
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}
