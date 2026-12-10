/**
 * Validate and load quiz files into the database (DATABASE_URL in .env.local).
 *   npm run quiz:load -- quizzes/2026-w51-git-basics.json [more.json …]
 */
import { readFileSync } from "node:fs";
import { QuizFileSchema } from "../src/lib/schemas";
import { closeDb } from "../src/server/db/client";
import { loadQuizFile } from "../src/server/quiz/load";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: npm run quiz:load -- <quiz.json> [more.json …]");
  process.exit(1);
}

let failed = 0;
for (const file of files) {
  try {
    const parsed = QuizFileSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.success) {
      console.error(`✗ ${file}: invalid — run npm run quiz:validate -- ${file}`);
      failed++;
      continue;
    }
    const { action } = await loadQuizFile(parsed.data);
    console.log(`✓ ${file}: ${action} "${parsed.data.slug}" (${parsed.data.kind})`);
  } catch (e) {
    console.error(`✗ ${file}: ${(e as Error).message}`);
    failed++;
  }
}
await closeDb();
process.exit(failed ? 1 : 0);
