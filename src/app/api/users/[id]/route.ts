// src/app/api/users/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const userId = Number.parseInt(id, 10);

  if (Number.isNaN(userId) || userId <= 0) {
    return NextResponse.json({ error: "ID user tidak valid." }, { status: 400 });
  }

  const canViewSensitive =
    session.role === "Admin" || session.userId === String(userId);

  try {
    const [user, tickets] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          nama: true,
          email: true,
          divisi: true,
          noTelp: canViewSensitive,
          status: true,
          companyId: true,
          branchId: true,
          company: { select: { id: true, nama: true } },
          branch: { select: { id: true, nama: true } },
          devices: {
            orderBy: { id: "desc" },
            select: {
              id: true,
              nama: true,
              kodeInventaris: true,
              merk: true,
              tipe: true,
              status: true,
              type: { select: { nama: true } },
            },
          },
          assignments: {
            orderBy: { tglMulai: "desc" },
            take: 50,
            select: {
              id: true,
              tglMulai: true,
              tglSelesai: true,
              device: {
                select: {
                  id: true,
                  nama: true,
                  kodeInventaris: true,
                  merk: true,
                  tipe: true,
                },
              },
            },
          },
        },
      }),
      canViewSensitive
        ? prisma.ticket.findMany({
            where: {
              OR: [
                { userId },
                { userTerkendalaId: userId },
                { teknisiId: userId },
              ],
            },
            orderBy: { tglLapor: "desc" },
            take: 50,
            select: {
              id: true,
              noTiket: true,
              judul: true,
              status: true,
              tglLapor: true,
              device: {
                select: {
                  id: true,
                  nama: true,
                  kodeInventaris: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    if (!user) {
      return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({
      ...user,
      tickets,
    });
  } catch (error) {
    console.error("Error GET /api/users/[id]:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail pengguna." },
      { status: 500 },
    );
  }
}