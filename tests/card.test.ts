import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import { app } from '../src/index'
import { prismaMock } from './vitest.setup'
import { PokemonType } from '../src/generated/prisma/models'

describe('Card Routes', () => {
  beforeEach(() => {
    // reset handled by vitest.setup
  })

  describe('GET /api/cards', () => {
    it('returns all cards sorted by pokedexNumber', async () => {
      const mockCards = [
        { id: 1, name: 'A', pokedexNumber: 1, type: PokemonType.Grass, hp: 10, attack: 5, imgUrl: null, createdAt: new Date(), updatedAt: new Date() },
        { id: 2, name: 'B', pokedexNumber: 2, type: PokemonType.Grass, hp: 20, attack: 6, imgUrl: null, createdAt: new Date(), updatedAt: new Date() },
      ]

      prismaMock.card.findMany.mockResolvedValue(mockCards as any)

      const res = await request(app).get('/api/cards')

      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(2)
      expect(prismaMock.card.findMany).toHaveBeenCalledWith({ orderBy: { pokedexNumber: 'asc' } })
    })

    it('returns empty array when no cards', async () => {
      prismaMock.card.findMany.mockResolvedValue([])

      const res = await request(app).get('/api/cards')

      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('500 on server error', async () => {
      prismaMock.card.findMany.mockRejectedValue(new Error('DB'))

      const res = await request(app).get('/api/cards')

      expect(res.status).toBe(500)
      expect(res.body).toEqual({ message: 'Server error' })
    })
  })
})
