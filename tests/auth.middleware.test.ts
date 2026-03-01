import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { authMiddleware } from '../src/middlewares/auth'
import { env } from '../src/env'

interface TestRequest extends Partial<Request> {
  headers?: any
  user?: any
}

describe('Auth Middleware', () => {
  let req: TestRequest
  let res: Partial<Response>
  let next: NextFunction

  beforeEach(() => {
    req = { headers: {} }
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    }
    next = vi.fn()
    vi.clearAllMocks()
  })

  it('401 if no token provided', () => {
    authMiddleware(req as Request & { user?: any }, res as Response, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({ message: 'No token provided' })
    expect(next).not.toHaveBeenCalled()
  })

  it('401 if invalid format', () => {
    req.headers = { authorization: 'Bearer' }
    authMiddleware(req as Request & { user?: any }, res as Response, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid token format' })
    expect(next).not.toHaveBeenCalled()
  })

  it('401 if token invalid', () => {
    req.headers = { authorization: 'Bearer invalid' }
    vi.spyOn(jwt, 'verify').mockImplementation(() => {
      throw new Error('bad')
    })

    authMiddleware(req as Request & { user?: any }, res as Response, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid or expired token' })
    expect(next).not.toHaveBeenCalled()
  })

  it('calls next and sets req.user when token valid', () => {
    const payload = { userId: 1, email: 'a@a.com' }
    const token = jwt.sign(payload, env.JWT_SECRET)
    req.headers = { authorization: `Bearer ${token}` }

    authMiddleware(req as Request & { user?: any }, res as Response, next)
    expect((req as any).user).toEqual(payload)
    expect((next as any)).toHaveBeenCalled()
  })
})
