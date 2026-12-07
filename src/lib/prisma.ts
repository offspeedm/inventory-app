import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

const cached = globalForPrisma.prisma;
const isClientUpToDate = Boolean(
  cached && "deviceStatusHistory" in cached && cached.deviceStatusHistory,
);

export const prisma =
  isClientUpToDate && cached ? cached : new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
