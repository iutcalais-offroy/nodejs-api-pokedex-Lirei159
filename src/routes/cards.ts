import { Router, Request, Response } from 'express'
import { prisma } from '../database'

const router = Router()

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
