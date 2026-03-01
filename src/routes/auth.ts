import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../database'

const router = Router()

/**
 * POST /api/auth/sign-up
 * Register a new user account.
 * Requires `email`, `username` and `password` in the request body.
 * Returns a JWT token and the created user profile on success.
 *
 * @param req - Express request containing { email, username, password }
 * @param res - Express response used to return status and json payload
 * @returns {Promise<Response>} 201 with token/user or appropriate error code
 * @throws {Error} when database or hashing operations fail
 */
router.post('/sign-up', async (req, res) => {
  try {
    const { email, username, password } = req.body

    if (!email || !username || !password) {
      return res.status(400).json({ message: 'Missing fields' })
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return res.status(409).json({ message: 'Email already used' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
      data: {
        email,
        username,
        password: hashedPassword,
      },
    })

    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET as string,
      { expiresIn: '7d' },
    )

    return res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
      },
    })
  } catch (error) {
    return res.status(500).json({ message: 'Server error' })
  }
})

/**
 * POST /api/auth/sign-in
 * Authenticate existing user with email and password.
 * On success returns JWT token and user information.
 *
 * @param req - Express request with { email, password }
 * @param res - Express response for token or error
 * @returns {Promise<Response>} 200 with token/user or 400/401/500 on failure
 * @throws {Error} if a database error occurs
 */
router.post('/sign-in', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ message: 'Missing fields' })
    }

    const user = await prisma.user.findUnique({
      where: { email },
    })

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const isValid = await bcrypt.compare(password, user.password)

    if (!isValid) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET as string,
      { expiresIn: '7d' },
    )

    return res.status(200).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
      },
    })
  } catch (error) {
    return res.status(500).json({ message: 'Server error' })
  }
})

export default router
