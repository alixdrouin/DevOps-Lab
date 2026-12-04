import mongoose from 'mongoose'
import StudySession from '../models/StudySession.js'
import { getDatabase } from '../config/database.js'
import { validateSessionUpdate } from '../utils/sessionValidation.js'

// STUD-12: Edit a tutoring session
export async function editSession (req, res, next) {
  try {
    const { id } = req.params

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        error: 'Invalid session ID'
      })
    }

    const session = await StudySession.findById(id).lean()

    if (!session) {
      return res.status(404).json({
        error: 'Session not found'
      })
    }

    if (String(session.tutorId) !== String(req.user.id)) {
      return res.status(403).json({
        error: 'Only the tutor can edit this session'
      })
    }

    if (session.status === 'Cancelled') {
      return res.status(409).json({
        error: 'Cannot edit a cancelled session'
      })
    }

    const validation = validateSessionUpdate(req.body)

    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error
      })
    }

    const updates = validation.data

    // Validate the resulting date and time
    if (
      updates.date !== undefined ||
      updates.time !== undefined
    ) {
      const date = updates.date ?? session.date
      const time = updates.time ?? session.time

      const sessionDateTime = new Date(
        `${date}T${time}:00`
      )

      if (
        Number.isNaN(sessionDateTime.getTime()) ||
        sessionDateTime <= new Date()
      ) {
        return res.status(400).json({
          error: 'Session date and time must be in the future'
        })
      }
    }

    // Count confirmed registrations
    if (updates.maxSeats !== undefined) {
      const db = getDatabase()

      const registeredCount = await db
        .collection('registrations')
        .countDocuments({
          sessionId: session._id,
          status: 'Confirmed'
        })

      if (updates.maxSeats < registeredCount) {
        return res.status(400).json({
          error: 'Maximum seats cannot be lower than registered students'
        })
      }
    }

    // Update only if the session is still active
    const updatedSession = await StudySession
      .findOneAndUpdate(
        {
          _id: session._id,
          tutorId: session.tutorId,
          status: 'Active'
        },
        {
          $set: updates
        },
        {
          returnDocument: 'after'
        }
      )
      .lean()

    if (!updatedSession) {
      return res.status(409).json({
        error: 'Session is no longer available for editing'
      })
    }

    return res.status(200).json({
      message: 'Session updated successfully',
      session: updatedSession
    })
  } catch (error) {
    next(error)
  }
}

// STUD-12: Cancel a tutoring session
export async function cancelSession (req, res, next) {
  try {
    const { id } = req.params

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        error: 'Invalid session ID'
      })
    }

    const session = await StudySession.findById(id).lean()

    if (!session) {
      return res.status(404).json({
        error: 'Session not found'
      })
    }

    if (String(session.tutorId) !== String(req.user.id)) {
      return res.status(403).json({
        error: 'Only the tutor can cancel this session'
      })
    }

    if (session.status === 'Cancelled') {
      return res.status(409).json({
        error: 'Session already cancelled'
      })
    }

    const cancelledSession = await StudySession
      .findOneAndUpdate(
        {
          _id: session._id,
          tutorId: session.tutorId,
          status: 'Active'
        },
        {
          $set: {
            status: 'Cancelled'
          }
        },
        {
          returnDocument: 'after'
        }
      )
      .lean()

    if (!cancelledSession) {
      return res.status(409).json({
        error: 'Session is no longer available for cancellation'
      })
    }

    return res.status(200).json({
      message: 'Session cancelled successfully',
      status: 'Cancelled'
    })
  } catch (error) {
    next(error)
  }
}
