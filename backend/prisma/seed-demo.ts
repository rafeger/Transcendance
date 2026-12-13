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

type DemoPlayer = {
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
    questionCount: number
    players: DemoPlayer[];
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

async function seedDemo(): Promise<void> {
    await resetDemo();
    const ids = await createDemoUsers();
}

seedDemo()
    .catch((e)=> {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
