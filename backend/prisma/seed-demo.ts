// npx tsx prisma/seed-demo.ts (make demo)

import { config } from "dotenv";
config({ path: "../.env" });
import {
  PrismaClient,
  Prisma,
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

async function seedDemo(): Promise<void> {
    await resetDemo();
}

seedDemo()
    .catch((e)=> {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
