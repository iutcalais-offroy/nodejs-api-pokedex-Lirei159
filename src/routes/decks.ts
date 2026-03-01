import { Router, Request, Response } from 'express'
import { prisma } from '../database'
import { authMiddleware } from '../middlewares/auth'

const router = Router()

// =================================================================
// CREATE DECK
// =================================================================

// POST /api/decks - Create a new deck
/**
 * Create a new deck for the authenticated user.
 * The request body must include a `name` string and an array of exactly
 * 10 card IDs (`cards`). All card IDs must exist in the database. The
 * new deck is associated with the user identified by `req.user.userId`.
 *
 * @param req - Express request, expects `req.user.userId` from authMiddleware
 * @param res - Express response used to send status and JSON payload
 * @returns {Promise<void>} 201 with created deck, 400/401/500 on error
 * @throws {Error} if database operations fail
 */
router.post(
  '/',
  authMiddleware,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId
      const { name, cards } = req.body

      if (!userId) {
        res.status(401).json({ error: 'Utilisateur non authentifié' })
        return
      }

      if (!name) {
        res.status(400).json({ error: 'Le nom du deck est requis' })
        return
      }

      if (!Array.isArray(cards) || cards.length !== 10) {
        res.status(400).json({ error: 'Le deck doit contenir exactement 10 cartes' })
        return
      }

      const distinctCardIds = [...new Set(cards as number[])]

      const existingCards = await prisma.card.findMany({
        where: {
          id: { in: distinctCardIds },
        },
        select: { id: true },
      })

      if (existingCards.length !== distinctCardIds.length) {
        res.status(400).json({ error: 'Certaines cartes sont invalides ou inexistantes' })
        return
      }

      const deck = await prisma.deck.create({
        data: {
          name,
          userId,
          cards: {
            create: cards.map((cardId: number) => ({
              cardId,
            })),
          },
        },
        include: {
          cards: {
            include: {
              card: true,
            },
          },
        },
      })

      res.status(201).json(deck)
    } catch (error) {
      console.error('Error creating deck:', error)
      res.status(500).json({ error: 'Erreur serveur lors de la création du deck' })
    }
  },
)

// =================================================================
// GET DECKS
// =================================================================

// GET /api/decks/mine - Get all decks of the authenticated user
/**
 * Retrieve all decks belonging to the authenticated user.
 * Uses the userId from `req.user` injected by authMiddleware.
 * Each deck is returned along with its associated cards.
 *
 * @param req - Express request containing authenticated user info
 * @param res - Express response used to send decks or error
 * @returns {Promise<void>} 200 with deck list or 401/500 on error
 * @throws {Error} database failures
 */
router.get('/mine', authMiddleware, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.userId

    if (!userId) {
      res.status(401).json({ error: 'Utilisateur non authentifié' })
      return
    }

    const decks = await prisma.deck.findMany({
      where: {
        userId: userId,
      },
      include: {
        cards: {
          include: {
            card: true,
          },
        },
      },
    })

    res.status(200).json(decks)
  } catch (error) {
    console.error('Error retrieving user decks:', error)
    res.status(500).json({ error: 'Erreur serveur lors de la récupération des decks' })
  }
})

// =================================================================
// GET DECK BY ID
// =================================================================

// GET /api/decks/:id - Get a specific deck by ID
/**
 * Fetch a particular deck by its ID, ensuring it belongs to the
 * authenticated user. Responds with 404 if not found or unauthorized.
 *
 * @param req - Express request with `params.id` and authenticated user
 * @param res - Express response for sending deck or error status
 * @returns {Promise<void>} 200 with deck, 400/401/404/500 on failure
 * @throws {Error} database errors
 */
router.get(
  '/:id',
  authMiddleware,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId
      const deckId = parseInt(req.params.id)

      if (!userId) {
        res.status(401).json({ error: 'Utilisateur non authentifié' })
        return
      }

      if (isNaN(deckId)) {
        res.status(400).json({ error: 'ID de deck invalide' })
        return
      }

      const deck = await prisma.deck.findFirst({
        where: {
          id: deckId,
          userId: userId,
        },
        include: {
          cards: {
            include: {
              card: true,
            },
          },
        },
      })

      if (!deck) {
        res.status(404).json({ error: 'Deck non trouvé ou accès non autorisé' })
        return
      }

      res.status(200).json(deck)
    } catch (error) {
      console.error('Error retrieving deck:', error)
      res.status(500).json({ error: 'Erreur serveur lors de la récupération du deck' })
    }
  },
)

// =================================================================
// UPDATE DECK
// =================================================================

// PATCH /api/decks/:id - Update a specific deck
/**
 * Update the name and/or card list of an existing deck owned by the
 * authenticated user. Validates ownership and card IDs.
 *
 * @param req - Express request carrying `params.id` and update payload in body
 * @param res - Express response used for success or error messages
 * @returns {Promise<void>} 200 with updated deck or error status codes
 * @throws {Error} if database operations fail
 */
router.patch(
  '/:id',
  authMiddleware,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId
      const deckId = parseInt(req.params.id)
      const { name, cards } = req.body

      if (!userId) {
        res.status(401).json({ error: 'Utilisateur non authentifié' })
        return
      }

      if (isNaN(deckId)) {
        res.status(400).json({ error: 'ID de deck invalide' })
        return
      }

      // Vérification que le deck appartient à l'utilisateur
      const existingDeck = await prisma.deck.findFirst({
        where: {
          id: deckId,
          userId: userId,
        },
      })

      if (!existingDeck) {
        res.status(404).json({ error: 'Deck non trouvé ou accès non autorisé' })
        return
      }

      // Préparation des données
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const updateData: any = {}

      if (name) {
        updateData.name = name
      }

      if (cards) {
        // Validation des cartes
        if (!Array.isArray(cards) || cards.length !== 10) {
          res.status(400).json({ error: 'Le deck doit contenir exactement 10 cartes' })
          return
        }

        const distinctCardIds = [...new Set(cards as number[])]
        const existingCards = await prisma.card.findMany({
          where: { id: { in: distinctCardIds } },
          select: { id: true },
        })

        if (existingCards.length !== distinctCardIds.length) {
          res.status(400).json({ error: 'Certaines cartes sont invalides ou inexistantes' })
          return
        }

        // Remplacement des cartes
        updateData.cards = {
          deleteMany: {},
          create: cards.map((cardId: number) => ({
            cardId,
          })),
        }
      }

      if (Object.keys(updateData).length === 0) {
        res.status(400).json({ error: 'Aucune donnée à mettre à jour' })
        return
      }

      const updatedDeck = await prisma.deck.update({
        where: { id: deckId },
        data: updateData,
        include: {
          cards: {
            include: { card: true },
          },
        },
      })

      res.status(200).json(updatedDeck)
    } catch (error) {
      console.error('Error updating deck:', error)
      res.status(500).json({ error: 'Erreur serveur lors de la modification du deck' })
    }
  },
)

// =================================================================
// DELETE DECK
// =================================================================

// DELETE /api/decks/:id - Delete a specific deck
/**
 * Permanently removes a deck and its associated cards from the database.
 * The deck must belong to the authenticated user.
 *
 * @param req - Express request with `params.id` of deck to delete
 * @param res - Express response to confirm deletion or report errors
 * @returns {Promise<void>} 200 on success or appropriate error codes
 * @throws {Error} on transaction failure
 */
router.delete(
  '/:id',
  authMiddleware,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId
      const deckId = parseInt(req.params.id)

      if (!userId) {
        res.status(401).json({ error: 'Utilisateur non authentifié' })
        return
      }

      if (isNaN(deckId)) {
        res.status(400).json({ error: 'ID de deck invalide' })
        return
      }

      // Vérification que le deck existe et appartient à l'utilisateur
      const existingDeck = await prisma.deck.findFirst({
        where: {
          id: deckId,
          userId: userId,
        },
      })

      if (!existingDeck) {
        res.status(404).json({ error: 'Deck non trouvé ou accès non autorisé' })
        return
      }

      // Suppression des cartes associées puis du deck
      await prisma.$transaction([
        prisma.deckCard.deleteMany({
          where: { deckId: deckId },
        }),
        prisma.deck.delete({
          where: { id: deckId },
        }),
      ])

      res.status(200).json({ message: 'Deck supprimé avec succès' })
    } catch (error) {
      console.error('Error deleting deck:', error)
      res.status(500).json({ error: 'Erreur serveur lors de la suppression du deck' })
    }
  },
)

export default router
