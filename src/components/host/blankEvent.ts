import type { EventInput, EventQuestion } from "@/lib/schemas";

/** Starting points for the event editor. Shared by the server page and the client editor. */
export const blankQuestion = (): EventQuestion => ({ prompt: "", options: ["", "", "", ""], correctIndex: 0, timeLimitSeconds: 20, points: 1 });
export const emptyEvent = (): EventInput => ({ title: "", description: "", questions: [blankQuestion()] });
