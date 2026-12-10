/**
 * Create a live room for a live quiz, owned by a host. Prints the join code.
 *   npm run room:create -- --quiz git-basics-live --host aryan
 */
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { closeDb, db } from "../src/server/db/client";
import { hosts } from "../src/server/db/schema";
import { createRoom } from "../src/server/rooms/create";

const { values } = parseArgs({ options: { quiz: { type: "string" }, host: { type: "string" } } });

try {
  if (!values.quiz || !values.host) {
    console.error("Usage: npm run room:create -- --quiz <live-quiz-slug> --host <username>");
    process.exitCode = 1;
  } else {
    const [host] = await db.select({ id: hosts.id }).from(hosts).where(eq(hosts.username, values.host.toLowerCase()));
    if (!host) {
      console.error(`✗ No host "${values.host}" — create one with npm run host:create`);
      process.exitCode = 1;
    } else {
      const room = await createRoom({ quizSlug: values.quiz, hostId: host.id });
      console.log(`✓ Room created. Join code: ${room.code}`);
      console.log(`  Players: /play/${room.code}   Host console: /host/${room.code}`);
    }
  }
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await closeDb();
}
