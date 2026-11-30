import { HttpError } from './HttpError.js'

/**
 * Wraps an async Express handler:
 *  - HttpError -> JSON { message } with its status
 *  - other errors -> global error handler (500)
 */
export const asyncHandler = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next)
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ message: err.message })
    }
    next(err)
  }
}
