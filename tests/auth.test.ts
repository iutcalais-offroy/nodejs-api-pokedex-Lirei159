import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import { app } from '../src/index'
import { prismaMock } from './vitest.setup'
import bcryptjs from 'bcryptjs'

vi.mock('bcryptjs')

describe('Auth Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('POST /api/auth/sign-up', () => {
    it('400 if missing fields', async () => {
      const res = await request(app).post('/api/auth/sign-up').send({ username: 'u' })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ message: 'Missing fields' })
    })

    it('409 if email already used', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 1, email: 'a@a.com' } as any)

      const res = await request(app)
        .post('/api/auth/sign-up')
        .send({ email: 'a@a.com', username: 'u', password: 'p' })

      expect(res.status).toBe(409)
      expect(res.body).toEqual({ message: 'Email already used' })
    })

    it('201 on success and returns token + user', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null)
      ;(bcryptjs.hash as any).mockResolvedValue('hashed')
      prismaMock.user.create.mockResolvedValue({ id: 2, email: 'b@b.com', username: 'u' } as any)

      const res = await request(app)
        .post('/api/auth/sign-up')
        .send({ email: 'b@b.com', username: 'u', password: 'p' })

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('token')
      expect(res.body.user).toEqual({ id: 2, email: 'b@b.com', username: 'u' })
    })

    it('500 on server error', async () => {
      prismaMock.user.findUnique.mockRejectedValue(new Error('DB'))

      const res = await request(app)
        .post('/api/auth/sign-up')
        .send({ email: 'c@c.com', username: 'u', password: 'p' })

      expect(res.status).toBe(500)
      expect(res.body).toEqual({ message: 'Server error' })
    })
  })

  describe('POST /api/auth/sign-in', () => {
    it('400 if missing fields', async () => {
      const res = await request(app).post('/api/auth/sign-in').send({ email: 'a@a.com' })
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ message: 'Missing fields' })
    })

    it('401 if user not found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null)

      const res = await request(app)
        .post('/api/auth/sign-in')
        .send({ email: 'not@found.com', password: 'p' })

      expect(res.status).toBe(401)
      expect(res.body).toEqual({ message: 'Invalid credentials' })
    })

    it('401 if invalid password', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 1, password: 'hashed' } as any)
      ;(bcryptjs.compare as any).mockResolvedValue(false)

      const res = await request(app)
        .post('/api/auth/sign-in')
        .send({ email: 'a@a.com', password: 'wrong' })

      expect(res.status).toBe(401)
      expect(res.body).toEqual({ message: 'Invalid credentials' })
    })

    it('200 and returns token + user on success', async () => {
      prismaMock.user.findUnique.mockResolvedValue({ id: 3, email: 'x@x.com', username: 'u', password: 'hashed' } as any)
      ;(bcryptjs.compare as any).mockResolvedValue(true)

      const res = await request(app)
        .post('/api/auth/sign-in')
        .send({ email: 'x@x.com', password: 'p' })

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('token')
      expect(res.body.user).toEqual({ id: 3, email: 'x@x.com', username: 'u' })
    })

    it('500 on server error', async () => {
      prismaMock.user.findUnique.mockRejectedValue(new Error('DB'))

      const res = await request(app)
        .post('/api/auth/sign-in')
        .send({ email: 'e@e.com', password: 'p' })

      expect(res.status).toBe(500)
      expect(res.body).toEqual({ message: 'Server error' })
    })
  })
})
