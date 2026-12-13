// npx tsx prisma/seed-demo.ts (make demo)

import { config } from "dotenv";
config({ path: "../.env" });
import {
  PrismaClient,
  Prisma,
  Mode
} from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import * as argon2 from "argon2";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

type DemoUser = {
    userName: string;
    email: string;
    password: string;
    bio?: string;
};

type DemoGamePlayer = {
    name: string; 
    score: number;
    correct: number; 
    rank: number;
    avgMs: number;
    streak: number;
};

type DemoGame = {
    daysAgo: number;  
    mode: Mode;
    questionCount: number;
    gamePlayer: DemoGamePlayer[];
};

const DEMO_USERS: DemoUser[] = [
    { userName: "paul", email: "paul@demo.local", password: "paul123", bio: "PAUL"},
    { userName: "tom", email: "tom@demo.local", password: "tom123"},
    { userName: "christine", email: "chris@demo.local", password: "chris123", bio:"Christine and the WHAT"},
    { userName: "sherry", email: "sherry@demo.local", password: "sherry123", bio: "Sherry bb"},
];


const DEMO_DOMAIN = "@demo.local";
async function resetDemo(): Promise<void> {
    const users = await prisma.user.findMany({
        where: { email: { endsWith: DEMO_DOMAIN } },
        select: { id: true },
    });
    const ids = users.map((u) => u.id);

    const games = await prisma.game.deleteMany({
        where: { players: { some: { userId: { in: ids } } } },
    });
    const deleted = await prisma.user.deleteMany({
        where: { email: { endsWith: DEMO_DOMAIN } },
    });
    console.log(`Reset: ${games.count} games, ${deleted.count} users deleted`);
}

async function createDemoUsers(): Promise<Map<string, number>>
{
    const hashes = await Promise.all(
        // give one user u, return ..
        DEMO_USERS.map((u) => argon2.hash(u.password,
            { type: argon2.argon2id }),
    ));
    const data = DEMO_USERS.map((u, i) => ({
        userName: u.userName,
        email: u.email,
        passHash: hashes[i],
        bio: u.bio,
    }))
    const rows = await prisma.user.createManyAndReturn({ data: data, select: { id: true, userName: true}});
    const map = new Map<string, number>(rows.map((r) => [r.userName, r.id]));
    console.log(`Users: ${rows.length} created`);
    return (map);
}

const DEMO_GAMES: DemoGame[] = [
    { daysAgo: 14, mode: Mode.DUEL, questionCount: 5, gamePlayer: [
        { name: "paul", score: 330, correct: 4, rank: 1, avgMs: 6100, streak: 3 },
        { name: "christine", score: 150, correct: 2, rank: 2, avgMs: 7800, streak: 2 },
    ]},
    { daysAgo: 13, mode: Mode.DUEL, questionCount: 5, gamePlayer: [
        { name: "tom",  score: 310, correct: 4, rank: 1, avgMs: 6400, streak: 3 },
        { name: "paul", score: 240, correct: 3, rank: 2, avgMs: 7800, streak: 2 },
    ]},
    { daysAgo: 12, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "christine", score: 560, correct: 7, rank: 1, avgMs: 5900, streak: 4 },
        { name: "sherry", score: 380, correct: 5, rank: 2, avgMs: 6100, streak: 3 },
    ]},
    { daysAgo: 11, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "paul",      score: 650, correct: 8, rank: 1, avgMs: 5200, streak: 5 },
        { name: "christine", score: 470, correct: 6, rank: 2, avgMs: 6600, streak: 3 },
    ]},
    { daysAgo: 10, mode: Mode.MULTIPLAYER, questionCount: 10, gamePlayer: [
        { name: "sherry", score: 590, correct: 7, rank: 1, avgMs: 4800, streak: 4 },
        { name: "paul",   score: 480, correct: 6, rank: 2, avgMs: 6100, streak: 3 },
        { name: "tom",    score: 300, correct: 4, rank: 3, avgMs: 7400, streak: 2 },
    ]},
    { daysAgo: 9, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "paul", score: 880, correct: 10, rank: 1, avgMs: 4100, streak: 10 },
        { name: "tom", score: 440, correct: 6, rank: 2, avgMs: 6000, streak: 3 },
    ]},
    { daysAgo: 8, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "sherry", score: 700, correct: 8, rank: 1, avgMs: 2600, streak: 5 },
        { name: "tom",    score: 290, correct: 4, rank: 2, avgMs: 8100, streak: 2 },
    ]},
    { daysAgo: 7, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "tom",  score: 420, correct: 5, rank: 1, avgMs: 6300, streak: 3 },
        { name: "paul", score: 390, correct: 5, rank: 2, avgMs: 6900, streak: 2 },
    ]},
    { daysAgo: 6, mode: Mode.MULTIPLAYER, questionCount: 15, gamePlayer: [
        { name: "christine", score: 870, correct: 11, rank: 1, avgMs: 5400, streak: 6 },
        { name: "paul",      score: 800, correct: 10, rank: 2, avgMs: 5600, streak: 5 },
        { name: "sherry",    score: 740, correct: 9,  rank: 3, avgMs: 4900, streak: 4 },
        { name: "tom",       score: 450, correct: 6,  rank: 4, avgMs: 7200, streak: 3 },
    ]},
    { daysAgo: 5, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "paul",      score: 560, correct: 7, rank: 1, avgMs: 5800, streak: 4 },
        { name: "christine", score: 450, correct: 6, rank: 2, avgMs: 6200, streak: 3 },
    ]},
    { daysAgo: 4, mode: Mode.DUEL, questionCount: 15, gamePlayer: [
        { name: "tom", score: 700, correct: 9, rank: 1, avgMs: 6000, streak: 5 },
        { name: "sherry", score: 610, correct: 8, rank: 2, avgMs: 7000, streak: 2 },
    ]},
    { daysAgo: 3, mode: Mode.MULTIPLAYER, questionCount: 10, gamePlayer: [
        { name: "paul",      score: 470, correct: 6, rank: 1, avgMs: 5300, streak: 3 },
        { name: "sherry",    score: 460, correct: 6, rank: 2, avgMs: 4700, streak: 4 },
        { name: "christine", score: 310, correct: 4, rank: 3, avgMs: 6900, streak: 2 },
    ]},
    { daysAgo: 2, mode: Mode.DUEL, questionCount: 5, gamePlayer: [
        { name: "sherry", score: 330, correct: 4, rank: 1, avgMs: 3900, streak: 3 },
        { name: "paul",   score: 250, correct: 3, rank: 2, avgMs: 6500, streak: 2 },
    ]},
    { daysAgo: 1, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "paul", score: 640, correct: 8, rank: 1, avgMs: 5100, streak: 6 },
        { name: "christine", score: 370, correct: 5, rank: 2, avgMs: 6000, streak: 1 }
    ]},
    { daysAgo: 0, mode: Mode.DUEL, questionCount: 10, gamePlayer: [
        { name: "paul", score: 560, correct: 7, rank: 1, avgMs: 5500, streak: 4 },
        { name: "tom",  score: 380, correct: 5, rank: 2, avgMs: 6800, streak: 2 },
    ]},
];

const DAY_MS = 24 * 60 * 60 * 1000;

// id d'un joueur de démo à partir de son nom ; erreur claire si faute de frappe
function idOf(ids: Map<string, number>, name: string): number {
    const id = ids.get(name);
    if (id === undefined) {
        throw new Error(`Unknown demo player ${name}`);
    }
    return id;
}

// Crée une partie terminée (Game + GameQuestion + GamePlayer), comme à la fin
// d'une vraie partie. Renvoie l'id du Game (les succès s'y rattachent).
async function createDemoGame(game: DemoGame,
    ids: Map<string, number>): Promise<number>
{
    const endedAt = new Date(Date.now() - game.daysAgo * DAY_MS);
    const startedAt = new Date(endedAt.getTime() - game.questionCount * 30_000); // ~30 s par question

    // questions au hasard, toutes catégories (partie "Mix" : categoryId et difficulty restent null)
    const questions = await prisma.$queryRaw<{ id: number }[]>`
        SELECT id FROM "Question" ORDER BY random() LIMIT ${game.questionCount}`;
    if (questions.length < game.questionCount) {
        throw new Error("Not enough questions: run the normal seed first");
    }

    const created = await prisma.game.create({
        data: {
            title: "DEMO",
            mode: game.mode,
            status: "FINISHED",
            startedAt,
            endedAt,
            questions: {
                create: questions.map((q, i) => ({ questionId: q.id, position: i })),
            },
            players: {
                create: game.gamePlayer.map((p) => ({
                    userId: idOf(ids, p.name),
                    score: p.score,
                    correctCount: p.correct,
                    answeredCount: game.questionCount, // pas de forfait : tout le monde a tout répondu
                    avgResponseMs: p.avgMs,
                    rank: p.rank,
                    finishedAt: endedAt,
                })),
            },
        },
        select: { id: true },
    });
    return created.id;
}

async function seedDemo(): Promise<void> {
    await resetDemo();
    const ids = await createDemoUsers();
    // une par une, de la plus ancienne à la plus récente (ordre utile pour les succès)
    for (const game of DEMO_GAMES) {
        await createDemoGame(game, ids);
    }
    console.log(`Games: ${DEMO_GAMES.length} created`);
}

seedDemo()
    .catch((e)=> {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
