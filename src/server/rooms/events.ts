import "server-only";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { ROOM_RULES } from "@/lib/rules";
import type { EventInput } from "@/lib/schemas";
import type { EventDetail, EventSummary, SaveEventResult } from "@/lib/types";
import { db, type Tx } from "@/server/db/client";
import { options, questions, quizzes, roomAnswers, rooms } from "@/server/db/schema";
import { generateRoomCode } from "./crypto";
import type { Actor } from "./host";

/**
 * Live quizzes. Every staff member can see them and open rooms for them; only the admin
 * writes, edits, duplicates or deletes them. A quiz can be edited freely until any room for it
 * has received answers; after that its questions are locked (scores depend on them) and the
 * admin duplicates it to make changes.
 */

type Executor = typeof db | Tx;

async function isLocked(quizId: string, ex: Executor = db): Promise<boolean> {
  const [row] = await ex
    .select({ n: count() })
    .from(roomAnswers)
    .innerJoin(rooms, eq(rooms.id, roomAnswers.roomId))
    .where(eq(rooms.quizId, quizId));
  return (row?.n ?? 0) > 0;
}

const live = eq(quizzes.kind, "live");

export async function listEvents(): Promise<EventSummary[]> {
  const rows = await db
    .select({ id: quizzes.id, title: quizzes.title, updatedAt: quizzes.updatedAt, questionCount: count(questions.id) })
    .from(quizzes)
    .leftJoin(questions, eq(questions.quizId, quizzes.id))
    .where(live)
    .groupBy(quizzes.id)
    .orderBy(desc(quizzes.updatedAt));
  if (rows.length === 0) return [];
  const answered = await db
    .selectDistinct({ quizId: rooms.quizId })
    .from(roomAnswers)
    .innerJoin(rooms, eq(rooms.id, roomAnswers.roomId))
    .where(inArray(rooms.quizId, rows.map((r) => r.id)));
  const lockedIds = new Set(answered.map((a) => a.quizId));
  return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString(), locked: lockedIds.has(r.id) }));
}

/** Full quiz for the editor, correct answers included. Callers must check the actor is the admin. */
export async function getEvent(id: string): Promise<EventDetail | null> {
  const [quiz] = await db.select().from(quizzes).where(and(eq(quizzes.id, id), live)).limit(1);
  if (!quiz) return null;
  const qs = await db.select().from(questions).where(eq(questions.quizId, id)).orderBy(asc(questions.position));
  const opts = qs.length
    ? await db.select().from(options).where(inArray(options.questionId, qs.map((q) => q.id))).orderBy(asc(options.position))
    : [];
  return {
    id,
    locked: await isLocked(id),
    input: {
      title: quiz.title,
      description: quiz.description,
      questions: qs.map((q) => {
        const own = opts.filter((o) => o.questionId === q.id);
        return {
          prompt: q.prompt,
          options: own.map((o) => o.label),
          correctIndex: Math.max(0, own.findIndex((o) => o.isCorrect)),
          timeLimitSeconds: q.timeLimitSeconds ?? ROOM_RULES.defaultQuestionSeconds,
          points: q.points,
        };
      }),
    },
  };
}

async function writeQuestions(tx: Tx, quizId: string, input: EventInput) {
  await tx.delete(questions).where(eq(questions.quizId, quizId)); // options cascade
  for (const [qi, q] of input.questions.entries()) {
    const [row] = await tx
      .insert(questions)
      .values({ quizId, position: qi, prompt: q.prompt, points: q.points, timeLimitSeconds: q.timeLimitSeconds })
      .returning({ id: questions.id });
    await tx
      .insert(options)
      .values(q.options.map((label, oi) => ({ questionId: row!.id, position: oi, label, isCorrect: oi === q.correctIndex })));
  }
}

/** Create (no id) or replace an event's content. */
export async function saveEvent(actor: Actor, input: EventInput, id?: string): Promise<SaveEventResult> {
  if (actor.role !== "admin") return { ok: false, error: "UNAUTHORIZED" };
  return db.transaction(async (tx) => {
    if (!id) {
      const [created] = await tx
        .insert(quizzes)
        .values({
          slug: `event-${generateRoomCode().toLowerCase()}-${Date.now().toString(36)}`,
          kind: "live",
          title: input.title,
          description: input.description,
          isPublished: true,
          hostId: actor.id,
        })
        .returning({ id: quizzes.id });
      await writeQuestions(tx, created!.id, input);
      return { ok: true, id: created!.id } as const;
    }
    const [quiz] = await tx.select().from(quizzes).where(and(eq(quizzes.id, id), eq(quizzes.kind, "live"))).for("update").limit(1);
    if (!quiz) return { ok: false, error: "NOT_FOUND" } as const;
    if (await isLocked(id, tx)) return { ok: false, error: "LOCKED" } as const;
    await tx.update(quizzes).set({ title: input.title, description: input.description, updatedAt: new Date() }).where(eq(quizzes.id, id));
    await writeQuestions(tx, id, input);
    return { ok: true, id } as const;
  });
}

export async function duplicateEvent(actor: Actor, id: string): Promise<SaveEventResult> {
  if (actor.role !== "admin") return { ok: false, error: "UNAUTHORIZED" };
  const event = await getEvent(id);
  if (!event) return { ok: false, error: "NOT_FOUND" };
  return saveEvent(actor, { ...event.input, title: `${event.input.title} (copy)`.slice(0, 120) });
}

/** Delete an event that has never been run. Events with rooms are kept: their results matter. */
export async function deleteEvent(actor: Actor, id: string): Promise<{ ok: boolean; error?: "UNAUTHORIZED" | "NOT_FOUND" | "HAS_ROOMS" }> {
  if (actor.role !== "admin") return { ok: false, error: "UNAUTHORIZED" };
  const [quiz] = await db.select().from(quizzes).where(and(eq(quizzes.id, id), live)).limit(1);
  if (!quiz) return { ok: false, error: "NOT_FOUND" };
  const [used] = await db.select({ n: count() }).from(rooms).where(eq(rooms.quizId, id));
  if (used?.n) return { ok: false, error: "HAS_ROOMS" };
  await db.delete(quizzes).where(eq(quizzes.id, id));
  return { ok: true };
}
