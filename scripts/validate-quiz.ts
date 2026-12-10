/**
 * Validate quiz files without touching the database.
 *   npm run quiz:validate                       → every quizzes/*.json
 *   npm run quiz:validate -- quizzes/a.json     → specific files
 * Exits with code 1 on any problem (used in CI).
 */
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { QuizFileSchema } from "../src/lib/schemas";

const args = process.argv.slice(2);
const files = args.length
  ? args
  : readdirSync("quizzes")
      .filter((f) => f.endsWith(".json"))
      .map((f) => join("quizzes", f));

let failed = 0;
const slugs = new Map<string, string>();

for (const file of files) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`✗ ${file}: not valid JSON (${(e as Error).message})`);
    failed++;
    continue;
  }
  const result = QuizFileSchema.safeParse(data);
  if (!result.success) {
    console.error(`✗ ${file}`);
    for (const issue of result.error.issues) console.error(`    ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    failed++;
    continue;
  }
  const { slug, kind, questions } = result.data;
  if (basename(file, ".json") !== slug) {
    console.error(`✗ ${file}: file name must be "${slug}.json"`);
    failed++;
    continue;
  }
  if (slugs.has(slug)) {
    console.error(`✗ ${file}: slug "${slug}" also used by ${slugs.get(slug)}`);
    failed++;
    continue;
  }
  slugs.set(slug, file);
  console.log(`✓ ${file} (${kind}, ${questions.length} questions)`);
}

if (files.length === 0) console.log("No quiz files found.");
process.exit(failed ? 1 : 0);
