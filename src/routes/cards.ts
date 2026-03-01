import { Router, Request, Response } from 'express'
import { prisma } from '../database'

const router = Router()

/**
 * GET /api/cards
 * Public endpoint that returns the complete catalogue of Pokemon cards.
 * Cards are ordered by their pokedexNumber in ascending order.
 *
 * @param _req - Express request object (unused)
 * @param res - Express response object
 * @returns {Promise<Response>} HTTP 200 with JSON array of cards on success,
 *   or HTTP 500 if an unexpected error occurs.
 * @throws {Error} When database query fails.
 */
router.get('/cards', async (_req: Request, res: Response) => {
  try {
    const cards = await prisma.card.findMany({
      orderBy: {
        pokedexNumber: 'asc',
      },
    })

    return res.status(200).json(cards)
  } catch (error) {
    console.error('Error fetching cards:', error)
    return res.status(500).json({ message: 'Server error' })
  }
})

export default router
