import { describe, expect, it } from "vitest";
import { RoomCodeSchema } from "@/lib/schemas";
import * as c from "@/server/rooms/crypto";

describe("room secrets", () => {
  it("issue valid codes, and verify passwords, host tokens and rejoin keys only when genuine", () => {
    for (let i = 0; i < 200; i++) expect(RoomCodeSchema.safeParse(c.generateRoomCode()).success).toBe(true);

    const stored = c.hashPassword("correct horse battery");
    expect([c.verifyPassword("correct horse battery", stored), c.verifyPassword("wrong", stored), c.verifyPassword("x", "garbage")]).toEqual([
      true,
      false,
      false,
    ]);

    const secret = "x".repeat(40);
    const now = new Date("2026-12-20T10:00:00Z");
    const token = c.createHostToken("host-1", secret, now, 1000);
    expect(c.verifyHostToken(token, secret, now)).toBe("host-1");
    expect(c.verifyHostToken(token.replace("host-1", "host-2"), secret, now)).toBeNull(); // tampered
    expect(c.verifyHostToken(token, "y".repeat(40), now)).toBeNull(); // wrong secret
    expect(c.verifyHostToken(token, secret, new Date(now.getTime() + 1000))).toBeNull(); // expired

    const key = c.generateRejoinKey();
    expect(c.rejoinKeyMatches(key, c.hashRejoinKey(key))).toBe(true);
    expect(c.rejoinKeyMatches(c.generateRejoinKey(), c.hashRejoinKey(key))).toBe(false);
  });
});
