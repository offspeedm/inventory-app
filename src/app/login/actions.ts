// src/app/login/actions.ts
"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { createSession, normalizeRole } from "@/lib/session";
import { isUserAktif } from "@/lib/status-filter";

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

type RateLimitEntry = { count: number; resetAt: number };

const globalForRateLimit = globalThis as unknown as {
  loginRateLimit?: Map<string, RateLimitEntry>;
};
const rateLimitStore =
  globalForRateLimit.loginRateLimit ?? new Map<string, RateLimitEntry>();
globalForRateLimit.loginRateLimit = rateLimitStore;

function getRateLimitKey(ip: string, email: string): string {
  return `${ip}|${email}`;
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry) return false;
  if (now > entry.resetAt) {
    rateLimitStore.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  // Bersihkan entri kadaluwarsa jika map membesar
  if (rateLimitStore.size > 500) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (now > v.resetAt) rateLimitStore.delete(k);
    }
  }
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function login(formData: FormData) {
  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!rawEmail || !password) {
    redirect("/login?error=invalid");
  }

  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  const clientIp =
    forwarded?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || "unknown";
  const rlKey = getRateLimitKey(clientIp, rawEmail);

  if (isRateLimited(rlKey)) {
    redirect("/login?error=rate_limited");
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: rawEmail, mode: "insensitive" } },
    select: { id: true, password: true, role: true, status: true },
  });

  if (!user || !user.password) {
    recordFailedAttempt(rlKey);
    redirect("/login?error=invalid");
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    recordFailedAttempt(rlKey);
    redirect("/login?error=invalid");
  }

  if (!isUserAktif(user.status)) {
    redirect("/login?error=inactive");
  }

  rateLimitStore.delete(rlKey);
  await createSession(user.id.toString(), normalizeRole(user.role));
  redirect("/dashboard");
}

export async function logout() {
  const { deleteSession } = await import("@/lib/session");
  await deleteSession();
  redirect("/login");
}