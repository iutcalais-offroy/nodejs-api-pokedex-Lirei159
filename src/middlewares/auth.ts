import jwt from 'jsonwebtoken'
import { Request, Response, NextFunction } from 'express'

interface JwtPayload {
  userId: number
  email: string
}

/**
 * Middleware to protect routes with JWT authentication.
 *
 * It expects an Authorization header with format `Bearer <token>`.
 * On success, the decoded payload is attached to `req.user`.
 *
 * @param req - Express request object. May gain `user` property.
 * @param res - Express response object used for error responses.
 * @param next - Callback to continue processing when authentication succeeds.
 * @returns {Response|void} A 401 response for missing/invalid tokens or
 *   nothing when the middleware calls `next()`.
 * @throws {Error} None, errors are caught and converted to 401 responses.
 */
export function authMiddleware(
  req: Request & { user?: JwtPayload },
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization

  if (!authHeader) {
    return res.status(401).json({ message: 'No token provided' })
  }

  const token = authHeader.split(' ')[1]

  if (!token) {
    return res.status(401).json({ message: 'Invalid token format' })
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET as string,
    ) as JwtPayload

    req.user = decoded
    return next()
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}
