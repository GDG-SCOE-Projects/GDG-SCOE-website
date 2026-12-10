import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { ROOM_RULES } from "@/lib/rules";
import type { EventInput } from "@/lib/schemas";
import type { EventDetail, EventSummary, SaveEventResult } from "@/lib/types";
import { db, type Tx } from "@/server/db/client";
import { options, questions, quizzes, roomAnswers, rooms } from "@/server/db/schema";
import { generateRoomCode } from "./crypto";

/**
 * Events: live quizzes written in the host dashboard. A host can edit an event freely until
 * any room for it has received answers; after that the questions are locked (scores depend
 * on them) and the host duplicates the event to make changes.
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

/** Events this host can run: their own, plus shared ones loaded from quiz files. */
const visibleTo = (hostId: string) => and(eq(quizzes.kind, "live"), or(eq(quizzes.hostId, hostId), isNull(quizzes.hostId)));

export async function listHostEvents(hostId: string): Promise<EventSummary[]> {
  const rows = await db
    .select({ id: quizzes.id, title: quizzes.title, updatedAt: quizzes.updatedAt, questionCount: count(questions.id) })
    .from(quizzes)
    .leftJoin(questions, eq(questions.quizId, quizzes.id))
    .where(visibleTo(hostId))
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

/** Full event for the editor, correct answers included. Host only. */
export async function getEvent(id: string, hostId: string): Promise<EventDetail | null> {
  const [quiz] = await db.select().from(quizzes).where(and(eq(quizzes.id, id), visibleTo(hostId))).limit(1);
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
export async function saveEvent(hostId: string, input: EventInput, id?: string): Promise<SaveEventResult> {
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
          hostId,
        })
        .returning({ id: quizzes.id });
      await writeQuestions(tx, created!.id, input);
      return { ok: true, id: created!.id } as const;
    }
    const [quiz] = await tx.select().from(quizzes).where(and(eq(quizzes.id, id), eq(quizzes.kind, "live"))).for("update").limit(1);
    if (!quiz || quiz.hostId !== hostId) return { ok: false, error: "NOT_FOUND" } as const;
    if (await isLocked(id, tx)) return { ok: false, error: "LOCKED" } as const;
    await tx.update(quizzes).set({ title: input.title, description: input.description, updatedAt: new Date() }).where(eq(quizzes.id, id));
    await writeQuestions(tx, id, input);
    return { ok: true, id } as const;
  });
}

export async function duplicateEvent(hostId: string, id: string): Promise<SaveEventResult> {
  const event = await getEvent(id, hostId);
  if (!event) return { ok: false, error: "NOT_FOUND" };
  return saveEvent(hostId, { ...event.input, title: `${event.input.title} (copy)`.slice(0, 120) });
}

/** Delete an event that has never been run. Events with rooms are kept: their results matter. */
export async function deleteEvent(hostId: string, id: string): Promise<{ ok: boolean; error?: "NOT_FOUND" | "HAS_ROOMS" }> {
  const [quiz] = await db.select().from(quizzes).where(and(eq(quizzes.id, id), eq(quizzes.hostId, hostId))).limit(1);
  if (!quiz) return { ok: false, error: "NOT_FOUND" };
  const [used] = await db.select({ n: count() }).from(rooms).where(eq(rooms.quizId, id));
  if (used?.n) return { ok: false, error: "HAS_ROOMS" };
  await db.delete(quizzes).where(eq(quizzes.id, id));
  return { ok: true };
}
