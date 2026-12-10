import "server-only";
import { cookies } from "next/headers";
import { env } from "@/server/env";
import { createHostToken, verifyHostToken } from "./crypto";

/** Cookie plumbing for hosts and players. httpOnly: scripts on the page can't read the secrets. */

const HOST_COOKIE = "gdg_host";
const HOST_TTL_MS = 12 * 60 * 60 * 1000;
const PLAYER_TTL_S = 12 * 60 * 60;
const playerCookie = (code: string) => `gdg_room_${code}`;
const secure = process.env.NODE_ENV === "production";

export async function getHostId(now = new Date()): Promise<string | null> {
  const token = (await cookies()).get(HOST_COOKIE)?.value;
  return token ? verifyHostToken(token, env.AUTH_SECRET, now) : null;
}

export async function setHostSession(hostId: string, now = new Date()) {
  (await cookies()).set(HOST_COOKIE, createHostToken(hostId, env.AUTH_SECRET, now, HOST_TTL_MS), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: HOST_TTL_MS / 1000,
  });
}

export async function clearHostSession() {
  (await cookies()).delete(HOST_COOKIE);
}

export async function getPlayerSession(code: string): Promise<{ playerId: string; rejoinKey: string } | null> {
  const value = (await cookies()).get(playerCookie(code))?.value;
  const dot = value?.indexOf(".") ?? -1;
  if (!value || dot <= 0) return null;
  return { playerId: value.slice(0, dot), rejoinKey: value.slice(dot + 1) };
}

export async function setPlayerSession(code: string, playerId: string, rejoinKey: string) {
  (await cookies()).set(playerCookie(code), `${playerId}.${rejoinKey}`, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: PLAYER_TTL_S,
  });
}
