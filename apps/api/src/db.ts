import { env } from "./env";
import { PrismaClient } from "./generated/prisma/client";

export const prisma = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
export type Db = typeof prisma;
export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
