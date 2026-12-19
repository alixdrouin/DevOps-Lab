import { HttpError } from './HttpError.js'

/**
 * Wraps an async Express handler:
 *  - HttpError -> JSON { error } with its status (same format as the rest of the API)
 *  - other errors -> global error handler (500)
 */
export const asyncHandler = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next)
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message })
    }
    next(err)
  }
}
