import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

type CachedClientWithDmmf = PrismaClient & {
  _runtimeDataModel?: {
    models?: {
      Device?: {
        fields?: { name: string }[];
      };
    };
  };
};

const cached = globalForPrisma.prisma as CachedClientWithDmmf | undefined;
const deviceFields = cached?._runtimeDataModel?.models?.Device?.fields;
const isClientUpToDate = Boolean(
  cached &&
    "deviceStatusHistory" in cached &&
    cached.deviceStatusHistory &&
    deviceFields?.some((f) => f.name === "tglGaransiBerakhir"),
);

export const prisma =
  isClientUpToDate && cached ? cached : new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
