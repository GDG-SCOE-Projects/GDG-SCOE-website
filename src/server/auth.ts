import "server-only";

/**
 * Participant identity for the weekly quiz.
 * Google sign-in (Auth.js) is agreed but deliberately NOT implemented yet.
 * Until it is, no one is signed in, so weekly start/submit actions return UNAUTHENTICATED.
 * When implementing: resolve the session, upsert `participants` by google_sub, return its id.
 */
export async function getCurrentParticipantId(): Promise<string | null> {
  return null;
}
