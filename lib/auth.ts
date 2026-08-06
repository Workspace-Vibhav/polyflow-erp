import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE = "polyflow_session";
const sessionSeconds = 60 * 60 * 12;

function secret() {
  try {
    return getCloudflareContext().env.SESSION_SECRET || "polyflow-local-demo-secret";
  } catch {
    return process.env.SESSION_SECRET || "polyflow-local-demo-secret";
  }
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createSessionToken(userId: string) {
  const expires = Math.floor(Date.now() / 1000) + sessionSeconds;
  const payload = `${userId}.${expires}`;
  return `${payload}.${signature(payload)}`;
}

export function verifySessionToken(token?: string) {
  if (!token) return null;
  const [userId, expiresValue, received] = token.split(".");
  if (!userId || !expiresValue || !received || Number(expiresValue) < Date.now() / 1000) return null;
  const expected = signature(`${userId}.${expiresValue}`);
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length || !timingSafeEqual(expectedBuffer, receivedBuffer)) return null;
  return userId;
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const userId = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return prisma.user.findFirst({
    where: { id: userId, active: true },
    select: { id: true, name: true, email: true, role: true },
  });
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" || process.env.COOKIE_SECURE === "true",
  path: "/",
  maxAge: sessionSeconds,
};
