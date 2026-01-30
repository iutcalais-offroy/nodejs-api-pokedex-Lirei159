import bcrypt from "bcryptjs";
import {readFileSync} from "fs";
import {join} from "path";
import {prisma} from "../src/database";
import {CardModel} from "../src/generated/prisma/models/Card";
import {PokemonType} from "../src/generated/prisma/enums";

// fonction pour mélanger les cartes présentes, renvoie un tableau de cartes
function getRandomCards(cards: CardModel[], count: number): CardModel[] {
    const possibleCards = [...cards];
    const result: CardModel[] = [];
    // boucle pour qui donne 10 cartes aléatoires, /!\ SANS REMISE
    for (let i = 0; i < count; i++) {
        const randomIndex = Math.floor(Math.random() * possibleCards.length);
        result.push(possibleCards[randomIndex]);
        possibleCards.splice(randomIndex, 1);
    }
    return result;
}



async function main() {
    console.log("🌱 Starting database seed...");

    await prisma.deckCard.deleteMany();
    await prisma.deck.deleteMany();
    await prisma.card.deleteMany();
    await prisma.user.deleteMany();


    const hashedPassword = await bcrypt.hash("password123", 10);

    await prisma.user.createMany({
        data: [
            {
                username: "red",
                email: "red@example.com",
                password: hashedPassword,
            },
            {
                username: "blue",
                email: "blue@example.com",
                password: hashedPassword,
            },
        ],
    });

    const redUser = await prisma.user.findUnique({where: {email: "red@example.com"}});
    const blueUser = await prisma.user.findUnique({where: {email: "blue@example.com"}});

    if (!redUser || !blueUser) {
        throw new Error("Failed to create users");
    }

    console.log("✅ Created users:", redUser.username, blueUser.username);

    const pokemonDataPath = join(__dirname, "data", "pokemon.json");
    const pokemonJson = readFileSync(pokemonDataPath, "utf-8");
    const pokemonData: CardModel[] = JSON.parse(pokemonJson);

    const createdCards = await Promise.all(
        pokemonData.map((pokemon) =>
            prisma.card.create({
                data: {
                    name: pokemon.name,
                    hp: pokemon.hp,
                    attack: pokemon.attack,
                    type: PokemonType[pokemon.type as keyof typeof PokemonType],
                    pokedexNumber: pokemon.pokedexNumber,
                    imgUrl: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.pokedexNumber}.png`,
                },
            })
        )
    );

    console.log(`✅ Created ${pokemonData.length} Pokemon cards`);

    // Création du deck de red 
    const redDeck = await prisma.deck.create({
    data: {
        name: "Starter Deck",
        userId: redUser.id,
        },
    });
    // init les cartes dans le deck de red
    const redCards = getRandomCards(createdCards, 10);
    await prisma.deckCard.createMany({
        data: redCards.map((card) => ({
            deckId: redDeck.id,
            cardId: card.id,
        })),
    });

    // Création du deck de blue
    const blueDeck = await prisma.deck.create({
    data: {
        name: "Starter Deck",
        userId: blueUser.id,
        },
    });
    // init les cartes dans le deck de blue
    const blueCards = getRandomCards(createdCards, 10);
    await prisma.deckCard.createMany({
        data: blueCards.map((card) => ({
            deckId: blueDeck.id,
            cardId: card.id,
        })),
    });


    console.log("\n🎉 Database seeding completed!");
}

main()
    .catch((e) => {
        console.error("❌ Error seeding database:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
