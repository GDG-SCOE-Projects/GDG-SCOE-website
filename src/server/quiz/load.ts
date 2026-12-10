import "server-only";
import { count, eq } from "drizzle-orm";
import type { QuizFile } from "@/lib/schemas";
import { db } from "@/server/db/client";
import { attempts, options, questions, quizzes, rooms } from "@/server/db/schema";

/**
 * Insert or replace a quiz from a validated quiz file, matched by slug, in one transaction.
 * Refuses to touch a quiz that already has attempts (weekly) or rooms (live): its answer key
 * must never change under existing scores — publish it under a new slug instead.
 */
export async function loadQuizFile(file: QuizFile): Promise<{ id: string; action: "created" | "replaced" }> {
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(quizzes).where(eq(quizzes.slug, file.slug)).limit(1);

    const fields = {
      kind: file.kind,
      title: file.title,
      description: file.description,
      instructions: file.instructions ?? null,
      startsAt: file.kind === "weekly" ? new Date(file.startsAt) : null,
      endsAt: file.kind === "weekly" ? new Date(file.endsAt) : null,
      timeLimitSeconds: file.kind === "weekly" ? file.timeLimitSeconds : null,
      isPublished: file.kind === "weekly" ? file.published : true,
    };

    let quizId: string;
    if (existing) {
      if (existing.kind !== file.kind) throw new Error(`"${file.slug}" exists as a ${existing.kind} quiz`);
      const [used] =
        existing.kind === "weekly"
          ? await tx.select({ n: count() }).from(attempts).where(eq(attempts.quizId, existing.id))
          : await tx.select({ n: count() }).from(rooms).where(eq(rooms.quizId, existing.id));
      if (used?.n) {
        throw new Error(
          `"${file.slug}" already has ${existing.kind === "weekly" ? "attempts" : "rooms"}; publish changes under a new slug`,
        );
      }
      await tx.delete(questions).where(eq(questions.quizId, existing.id)); // options cascade
      await tx.update(quizzes).set(fields).where(eq(quizzes.id, existing.id));
      quizId = existing.id;
    } else {
      const [created] = await tx.insert(quizzes).values({ slug: file.slug, ...fields }).returning({ id: quizzes.id });
      quizId = created!.id;
    }

    // Normalise both kinds to one shape: only live questions carry their own timer.
    const items =
      file.kind === "live"
        ? file.questions.map((q) => ({ ...q, timeLimitSeconds: q.timeLimitSeconds as number | null }))
        : file.questions.map((q) => ({ ...q, timeLimitSeconds: null as number | null }));

    for (const [qi, q] of items.entries()) {
      const [question] = await tx
        .insert(questions)
        .values({
          quizId,
          position: qi,
          prompt: q.prompt,
          points: q.points,
          timeLimitSeconds: q.timeLimitSeconds,
        })
        .returning({ id: questions.id });
      await tx
        .insert(options)
        .values(q.options.map((o, oi) => ({ questionId: question!.id, position: oi, label: o.label, isCorrect: o.correct })));
    }
    return { id: quizId, action: existing ? "replaced" : "created" } as const;
  });
}
