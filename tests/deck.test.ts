import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import { app } from '../src/index'
import { prismaMock } from './vitest.setup'
import jwt from 'jsonwebtoken'
import { env } from '../src/env'

describe('Deck Routes', () => {
  const userId = 1
  const token = jwt.sign({ userId, email: 'test@test.com' }, env.JWT_SECRET)
  const authHeader = `Bearer ${token}`

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('POST /api/decks', () => {
    it('401 if not authenticated', async () => {
      const res = await request(app).post('/api/decks').send({ name: 'Test', cards: [1,2,3,4,5,6,7,8,9,10] })
      expect(res.status).toBe(401)
    })

    it('400 if name missing', async () => {
      const res = await request(app).post('/api/decks').set('Authorization', authHeader).send({ cards: [1,2,3,4,5,6,7,8,9,10] })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Le nom du deck est requis')
    })

    it('400 if cards not array or not 10', async () => {
      const res = await request(app).post('/api/decks').set('Authorization', authHeader).send({ name: 'T', cards: [1,2,3] })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Le deck doit contenir exactement 10 cartes')
    })

    it('400 if some cards do not exist', async () => {
      prismaMock.card.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }] as any)
      const res = await request(app).post('/api/decks').set('Authorization', authHeader).send({ name: 'T', cards: [1,2,3,4,5,6,7,8,9,10] })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Certaines cartes sont invalides ou inexistantes')
    })

    it('201 on success', async () => {
      const cardsInput = [1,2,3,4,5,6,7,8,9,10]
      prismaMock.card.findMany.mockResolvedValue(cardsInput.map(id => ({ id })) as any)
      const createdDeck = { id: 100, name: 'Test Deck', userId, cards: [], createdAt: new Date(), updatedAt: new Date() }
      prismaMock.deck.create.mockResolvedValue(createdDeck as any)

      const res = await request(app).post('/api/decks').set('Authorization', authHeader).send({ name: 'Test Deck', cards: cardsInput })
      expect(res.status).toBe(201)
      expect(res.body.name).toBe('Test Deck')
      expect(prismaMock.deck.create).toHaveBeenCalled()
    })

    it('500 on server error', async () => {
      prismaMock.card.findMany.mockRejectedValue(new Error('DB'))
      const res = await request(app).post('/api/decks').set('Authorization', authHeader).send({ name: 'Test', cards: [1,2,3,4,5,6,7,8,9,10] })
      expect(res.status).toBe(500)
    })
  })

  describe('GET /api/decks/mine', () => {
    it('401 if not authenticated', async () => {
      const res = await request(app).get('/api/decks/mine')
      expect(res.status).toBe(401)
    })

    it('returns user decks', async () => {
      const decks = [ { id: 1, name: 'D1', userId, cards: [], createdAt: new Date(), updatedAt: new Date() } ]
      prismaMock.deck.findMany.mockResolvedValue(decks as any)

      const res = await request(app).get('/api/decks/mine').set('Authorization', authHeader)
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(prismaMock.deck.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId } }))
    })

    it('returns empty array if none', async () => {
      prismaMock.deck.findMany.mockResolvedValue([])
      const res = await request(app).get('/api/decks/mine').set('Authorization', authHeader)
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('500 on server error', async () => {
      prismaMock.deck.findMany.mockRejectedValue(new Error('DB'))
      const res = await request(app).get('/api/decks/mine').set('Authorization', authHeader)
      expect(res.status).toBe(500)
    })
  })

  describe('GET /api/decks/:id', () => {
    it('401 if not authenticated', async () => {
      const res = await request(app).get('/api/decks/1')
      expect(res.status).toBe(401)
    })

    it('400 if invalid id', async () => {
      const res = await request(app).get('/api/decks/abc').set('Authorization', authHeader)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('ID de deck invalide')
    })

    it('404 if not found', async () => {
      prismaMock.deck.findFirst.mockResolvedValue(null)
      const res = await request(app).get('/api/decks/999').set('Authorization', authHeader)
      expect(res.status).toBe(404)
    })

    it('returns deck if found', async () => {
      const deck = { id: 1, name: 'My Deck', userId, cards: [], createdAt: new Date(), updatedAt: new Date() }
      prismaMock.deck.findFirst.mockResolvedValue(deck as any)
      const res = await request(app).get('/api/decks/1').set('Authorization', authHeader)
      expect(res.status).toBe(200)
      expect(res.body.id).toBe(1)
    })

    it('500 on server error', async () => {
      prismaMock.deck.findFirst.mockRejectedValue(new Error('DB'))
      const res = await request(app).get('/api/decks/1').set('Authorization', authHeader)
      expect(res.status).toBe(500)
    })
  })

  describe('PATCH /api/decks/:id', () => {
    it('401 if not authenticated', async () => {
      const res = await request(app).patch('/api/decks/1').send({ name: 'New' })
      expect(res.status).toBe(401)
    })

    it('400 if invalid id', async () => {
      const res = await request(app).patch('/api/decks/abc').set('Authorization', authHeader).send({ name: 'New' })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('ID de deck invalide')
    })

    it('404 if deck not found', async () => {
      prismaMock.deck.findFirst.mockResolvedValue(null)
      const res = await request(app).patch('/api/decks/999').set('Authorization', authHeader).send({ name: 'New' })
      expect(res.status).toBe(404)
    })

    it('400 if no data to update', async () => {
      const existingDeck = { id:1, name: 'Old', userId }
      prismaMock.deck.findFirst.mockResolvedValue(existingDeck as any)
      const res = await request(app).patch('/api/decks/1').set('Authorization', authHeader).send({})
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Aucune donnée à mettre à jour')
    })

    it('update name', async () => {
      const existingDeck = { id:1, name: 'Old', userId }
      prismaMock.deck.findFirst.mockResolvedValue(existingDeck as any)
      prismaMock.deck.update.mockResolvedValue({ ...existingDeck, name: 'New' } as any)
      const res = await request(app).patch('/api/decks/1').set('Authorization', authHeader).send({ name: 'New' })
      expect(res.status).toBe(200)
      expect(res.body.name).toBe('New')
    })

    it('400 if invalid cards array', async () => {
      const existingDeck = { id:1, name: 'Old', userId }
      prismaMock.deck.findFirst.mockResolvedValue(existingDeck as any)
      const res = await request(app).patch('/api/decks/1').set('Authorization', authHeader).send({ cards: [1,2,3] })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Le deck doit contenir exactement 10 cartes')
    })

    it('400 if some cards invalid', async () => {
      const existingDeck = { id:1, name: 'Old', userId }
      prismaMock.deck.findFirst.mockResolvedValue(existingDeck as any)
      prismaMock.card.findMany.mockResolvedValue([{ id: 1 }] as any)
      const res = await request(app).patch('/api/decks/1').set('Authorization', authHeader).send({ cards: [1,2,3,4,5,6,7,8,9,10] })
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Certaines cartes sont invalides ou inexistantes')
    })

    it('update cards successfully', async () => {
      const existingDeck = { id:1, name: 'Old', userId }
      const newCards = [1,2,3,4,5,6,7,8,9,10]
      prismaMock.deck.findFirst.mockResolvedValue(existingDeck as any)
      prismaMock.card.findMany.mockResolvedValue(newCards.map(id => ({ id })) as any)
      prismaMock.deck.update.mockResolvedValue({ ...existingDeck, cards: [] } as any)
      const res = await request(app).patch('/api/decks/1').set('Authorization', authHeader).send({ cards: newCards })
      expect(res.status).toBe(200)
    })

    it('500 on server error', async () => {
      prismaMock.deck.findFirst.mockRejectedValue(new Error('DB'))
      const res = await request(app).patch('/api/decks/1').set('Authorization', authHeader).send({ name: 'New' })
      expect(res.status).toBe(500)
    })
  })

  describe('DELETE /api/decks/:id', () => {
    it('401 if not authenticated', async () => {
      const res = await request(app).delete('/api/decks/1')
      expect(res.status).toBe(401)
    })

    it('400 if invalid id', async () => {
      const res = await request(app).delete('/api/decks/abc').set('Authorization', authHeader)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('ID de deck invalide')
    })

    it('404 if deck not found', async () => {
      prismaMock.deck.findFirst.mockResolvedValue(null)
      const res = await request(app).delete('/api/decks/999').set('Authorization', authHeader)
      expect(res.status).toBe(404)
    })

    it('delete deck successfully', async () => {
      const existingDeck = { id:1, userId }
      prismaMock.deck.findFirst.mockResolvedValue(existingDeck as any)
      prismaMock.$transaction.mockResolvedValue([{}, {}] as any)
      const res = await request(app).delete('/api/decks/1').set('Authorization', authHeader)
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ message: 'Deck supprimé avec succès' })
    })

    it('500 on server error', async () => {
      prismaMock.deck.findFirst.mockRejectedValue(new Error('DB'))
      const res = await request(app).delete('/api/decks/1').set('Authorization', authHeader)
      expect(res.status).toBe(500)
    })
  })
})
