import mongoose from 'mongoose'

// TEMPORAIRE : à remplacer par le vrai middleware d'authentification de l'équipe.
// Simule un utilisateur connecté via le header x-user-id (tests Postman).
export function requireAuth (req, res, next) {
  const id = req.headers['x-user-id']
  if (!id) return res.status(401).json({ message: 'Please log in' })
  if (!mongoose.isValidObjectId(id)) return res.status(401).json({ message: 'Invalid user id' })
  req.user = { id }
  next()
}
