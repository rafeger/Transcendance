// npx tsx prisma/seed-demo.ts (make demo)

import { config } from "dotenv";
config({ path: "../.env" });
import {
  PrismaClient,
  Prisma,
  Mode,
  FriendshipStatus
} from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import * as argon2 from "argon2";

import { totalXp, xpForGame } from "../src/progression/progression.js";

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

const DAY_MS = 25 * 60 * 60 * 1000;

function idOf (ids: Map<string, number>, name: string): number {
    const id = ids.get(name);
    if (id === undefined){
        throw new Error( `UNKNOWN DEMO PLAYER ${name}`);
    }

    return id;
}

async function createDemoGame(game: DemoGame, 
    ids: Map<string, number>): Promise<number>
{
    const endedAt = new Date(Date.now() - game.daysAgo * DAY_MS);
    const startedAt = new Date(endedAt.getTime() - game.questionCount * 30_000);

    const questions = await prisma.$queryRaw< { id: number }[]>
        `SELECT id FROM "Question" ORDER BY random() LIMIT ${game.questionCount}`;
    if (questions.length < game.questionCount) {
        throw new Error("Not enough questions: run the normal seed first !");
    }
    
    const created = await prisma.game.create({
        data: {
            title: "DEMO",
            mode: game.mode,
            status: "FINISHED",
            startedAt,
            endedAt,
            questions: {
                create: questions.map((q, i) => ({questionId: q.id, position: i })),
            },
            players: {
                create: game.gamePlayer.map((p) => ({
                    userId: idOf(ids, p.name),
                    score: p.score,
                    correctCount: p.correct,
                    answeredCount: game.questionCount, 
                    avgResponseMs: p.avgMs,
                    rank: p.rank,
                    finishedAt: endedAt,
                })),
            },
        },
        select: { id: true },
    });
    for (const p of game.gamePlayer){
        const won = p.rank === 1 && game.gamePlayer.filter((o) => o.rank === 1).length 
        === 1;
        const xp = totalXp(xpForGame({ forfeit: false, correctCount: p.correct, won }));
        await prisma.user.update({
            where: { id: idOf(ids, p.name) },
            data:
            {
                totalScore: { increment: p.score },
                gamesPlayed: { increment: 1 },
                xp:          { increment: xp },
            },
        });
    }
    return created.id;
}

type DemoAchievement = {
    name: string;
    code: string;
    daysAgo: number;
};

const DEMO_ACHIEVEMENTS: DemoAchievement[] = [
    { name: "paul", code: "first_game", daysAgo: 14 },
    { name: "paul", code: "first_win",  daysAgo: 14 },
    { name: "paul", code: "perfect",    daysAgo: 9 },
    { name: "paul", code: "streak_10",  daysAgo: 9 },
    { name: "paul", code: "full_house", daysAgo: 6 },
    { name: "paul", code: "games_10",   daysAgo: 2 },

    { name: "tom", code: "first_game", daysAgo: 13 },
    { name: "tom", code: "first_win",  daysAgo: 13 },
    { name: "tom", code: "full_house", daysAgo: 6 },

    { name: "christine", code: "first_game", daysAgo: 14 },
    { name: "christine", code: "first_win",  daysAgo: 12 },
    { name: "christine", code: "full_house", daysAgo: 6 },

    { name: "sherry", code: "first_game", daysAgo: 12 },
    { name: "sherry", code: "first_win",  daysAgo: 10 },
    { name: "sherry", code: "lightning",  daysAgo: 8 },
    { name: "sherry", code: "full_house", daysAgo: 6 },
];

async function createDemoAchievements(ids: Map<string, number>): Promise<void> {
    for (const a of DEMO_ACHIEVEMENTS) {
        await prisma.userAchievement.create({
            data: {
                userId: idOf(ids, a.name),
                code: a.code,
                unlockedAt: new Date(Date.now() - a.daysAgo * DAY_MS),
            },
        });
    }
    console.log(`Achievements: ${DEMO_ACHIEVEMENTS.length} created`);
}

type DemoFriendship = {
    from: string;
    to: string;
    status: FriendshipStatus;
};

const DEMO_FRIENDSHIPS: DemoFriendship[] = [
    { from: "paul",      to: "tom",       status: FriendshipStatus.ACCEPTED },
    { from: "paul",      to: "christine", status: FriendshipStatus.ACCEPTED },
    { from: "sherry",    to: "tom",       status: FriendshipStatus.ACCEPTED },
    { from: "sherry",    to: "paul",      status: FriendshipStatus.PENDING },
    { from: "christine", to: "sherry",    status: FriendshipStatus.PENDING },
];

async function createDemoFriendships(ids: Map<string, number>): Promise<void> {
    for (const f of DEMO_FRIENDSHIPS) {
        await prisma.friendship.create({
            data: {
                userId: idOf(ids, f.from),
                friendId: idOf(ids, f.to),
                status: f.status,
            },
        });
    }
    console.log(`Friendships: ${DEMO_FRIENDSHIPS.length} created`);
}

async function seedDemo(): Promise<void> {
    await resetDemo();
    const ids = await createDemoUsers();
    for (const game of DEMO_GAMES){
        await createDemoGame(game, ids);
    }
    console.log(`Games: ${DEMO_GAMES.length} created`);
    await createDemoAchievements(ids);
    await createDemoFriendships(ids);
}

seedDemo()
    .catch((e)=> {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });


// docker compose -f dev/compose.yml -p transcendance_dev exec db sh -c \
//   'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT \"userName\", \"gamesPlayed\", \"totalScore\", xp FROM \"User\" WHERE email LIKE '"'"'%@demo.local'"'"' ORDER BY xp DESC;"'