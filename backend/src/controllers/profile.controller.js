import mongoose from 'mongoose'
import User from '../models/User.js'
import { validateProfile } from '../utils/profileValidation.js'

// Format public profile information
function formatProfile (user) {
  return {
    id: user._id.toString(),
    name: user.name,
    year: user.year ?? null,
    major: user.major ?? '',
    bio: user.bio ?? ''
  }
}

// GET - List all profiles
export async function listProfiles (_req, res, next) {
  try {
    const users = await User.find()
      .publicProfile()
      .lean()

    res.status(200).json(users.map(formatProfile))
  } catch (error) {
    next(error)
  }
}

// GET - View a specific profile
export async function getProfile (req, res, next) {
  try {
    const { id } = req.params

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(404).json({
        error: 'Profile not found'
      })
    }

    const user = await User.findById(id)
      .publicProfile()
      .lean()

    if (!user) {
      return res.status(404).json({
        error: 'Profile not found'
      })
    }

    res.status(200).json(formatProfile(user))
  } catch (error) {
    next(error)
  }
}

// PUT - Complete or update a profile
export async function updateProfile (req, res, next) {
  try {
    const { id } = req.params

    if (!req.user?.id) {
      return res.status(401).json({
        error: 'Authentication required'
      })
    }

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(404).json({
        error: 'Profile not found'
      })
    }

    if (String(req.user.id).toLowerCase() !== id.toLowerCase()) {
      return res.status(403).json({
        error: 'You can only update your own profile'
      })
    }

    const validation = validateProfile(req.body)

    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error
      })
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: validation.data },
      {
        returnDocument: 'after'
      }
    )
      .publicProfile()
      .lean()

    if (!user) {
      return res.status(404).json({
        error: 'Profile not found'
      })
    }

    res.status(200).json(formatProfile(user))
  } catch (error) {
    next(error)
  }
}

// DELETE - Reset profile information
export async function deleteProfile (req, res, next) {
  try {
    const { id } = req.params

    if (!req.user?.id) {
      return res.status(401).json({
        error: 'Authentication required'
      })
    }

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(404).json({
        error: 'Profile not found'
      })
    }

    if (String(req.user.id).toLowerCase() !== id.toLowerCase()) {
      return res.status(403).json({
        error: 'You can only reset your own profile'
      })
    }

    const user = await User.findByIdAndUpdate(
      id,
      {
        $unset: {
          year: '',
          major: '',
          bio: ''
        }
      },
      {
        returnDocument: 'after'
      }
    )
      .select('_id')
      .lean()

    if (!user) {
      return res.status(404).json({
        error: 'Profile not found'
      })
    }

    res.status(204).send()
  } catch (error) {
    next(error)
  }
}
